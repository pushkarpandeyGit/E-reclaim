# What this file does in E-Reclaim:
# Automated Day 10 benchmark runner: evaluates all 100 images in backend/benchmark/labels.json
# through Day 9's real pHash + 2-Pass Gemini Vision pipeline, prints a 2x2 + 6-class
# confusion matrix, and writes backend/benchmark/results.json + BENCHMARK_REPORT.md.

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path
import statistics
import time

from fastapi import HTTPException
import imagehash

from app.vision_agent import (
    PHASH_MAX_DISTANCE,
    Pass2VerifierResult,
    _apply_guardrails,
    _get_fast_gemini_model,
    _get_gemini_client,
    _get_gemini_model,
    _run_pass1_classifier,
    _run_pass2_verifier,
    prepare_image_and_phash,
)

BENCHMARK_DIR = Path(__file__).resolve().parent.parent / "benchmark"
PHOTOS_DIR = BENCHMARK_DIR / "photos"
LABELS_PATH = BENCHMARK_DIR / "labels.json"
RESULTS_PATH = BENCHMARK_DIR / "results.json"
REPORT_PATH = BENCHMARK_DIR / "BENCHMARK_REPORT.md"

CATEGORIES = ("phone", "laptop", "charger", "audio", "battery", "lab_gear")


def _nearest_phash_match(
    phash_hex: str,
    seen_phashes: list[tuple[str, str]],
) -> tuple[str | None, int | None]:
    """Find the closest previously stored pHash within PHASH_MAX_DISTANCE."""
    target = imagehash.hex_to_hash(phash_hex)
    best_id: str | None = None
    best_dist: int | None = None
    for item_id, stored_hex in seen_phashes:
        dist = int(target - imagehash.hex_to_hash(stored_hex))
        if dist <= PHASH_MAX_DISTANCE and (best_dist is None or dist < best_dist):
            best_id = item_id
            best_dist = dist
    return best_id, best_dist


def _evaluate_unique_item(client, item: dict, seen_phashes: list[tuple[str, str]]) -> dict:
    """Run Checkpoint 1 (pHash) + Checkpoints 2 & 3 (Pass 1 + Pass 2) on one base image."""
    img_path = PHOTOS_DIR / item["rel_path"]
    raw_bytes = img_path.read_bytes()

    t0 = time.perf_counter()
    phash_hex, norm_bytes, mime_type = prepare_image_and_phash(raw_bytes)
    dup_id, dup_dist = _nearest_phash_match(phash_hex, seen_phashes)
    if dup_id is not None:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        return {
            **item,
            "image_phash": phash_hex,
            "duplicate_blocked": True,
            "matched_id": dup_id,
            "matched_distance": dup_dist,
            "pass1_is_ewaste": None,
            "pass1_category": None,
            "pass1_condition": None,
            "predicted_ewaste": False,
            "predicted_category": None,
            "predicted_condition": None,
            "override_applied": False,
            "skipped_pass2": True,
            "reason": f"False duplicate collision with {dup_id} (distance={dup_dist})",
            "confidence": None,
            "latency_ms": latency_ms,
            "error": None,
        }

    try:
        pass1 = _run_pass1_classifier(client, norm_bytes, mime_type, notes=None)
        skipped_pass2 = (not pass1.is_ewaste) and (pass1.confidence >= 0.85)
        if skipped_pass2:
            pass2 = Pass2VerifierResult(
                verified_is_ewaste=False,
                verified_category=None,
                verified_condition_grade=None,
                override_applied=False,
                verification_reason=pass1.rejection_reason or "Rejected immediately by Pass 1 trap filter.",
                confidence=pass1.confidence,
            )
        else:
            pass2 = _run_pass2_verifier(client, norm_bytes, mime_type, pass1=pass1)
            pass2 = _apply_guardrails(pass1, pass2)

        latency_ms = round((time.perf_counter() - t0) * 1000)
        return {
            **item,
            "image_phash": phash_hex,
            "duplicate_blocked": False,
            "matched_id": None,
            "matched_distance": None,
            "pass1_is_ewaste": pass1.is_ewaste,
            "pass1_category": pass1.category,
            "pass1_condition": pass1.condition_grade,
            "predicted_ewaste": bool(pass2.verified_is_ewaste),
            "predicted_category": pass2.verified_category if pass2.verified_is_ewaste else None,
            "predicted_condition": pass2.verified_condition_grade if pass2.verified_is_ewaste else None,
            "override_applied": bool(pass2.override_applied),
            "skipped_pass2": skipped_pass2,
            "reason": pass2.verification_reason,
            "confidence": round(float(pass2.confidence), 3),
            "latency_ms": latency_ms,
            "error": None,
        }
    except HTTPException as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        return {
            **item,
            "image_phash": phash_hex,
            "duplicate_blocked": False,
            "matched_id": None,
            "matched_distance": None,
            "pass1_is_ewaste": None,
            "pass1_category": None,
            "pass1_condition": None,
            "predicted_ewaste": None,
            "predicted_category": None,
            "predicted_condition": None,
            "override_applied": False,
            "skipped_pass2": False,
            "reason": str(exc.detail),
            "confidence": None,
            "latency_ms": latency_ms,
            "error": str(exc.detail),
        }


def _evaluate_duplicate_item(
    item: dict,
    seen_phashes: list[tuple[str, str]],
    source_hash_map: dict[str, str],
) -> dict:
    """Run local Checkpoint 1 pHash duplicate shield against a cropped/tweaked variant."""
    img_path = PHOTOS_DIR / item["rel_path"]
    t0 = time.perf_counter()
    phash_hex, _, _ = prepare_image_and_phash(img_path.read_bytes())
    dup_id, dup_dist = _nearest_phash_match(phash_hex, seen_phashes)
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    src_rel = item.get("expected_duplicate_of")
    src_hex = source_hash_map.get(src_rel or "")
    src_dist = int(imagehash.hex_to_hash(phash_hex) - imagehash.hex_to_hash(src_hex)) if src_hex else None

    return {
        **item,
        "image_phash": phash_hex,
        "duplicate_blocked": dup_id is not None,
        "matched_id": dup_id,
        "matched_distance": dup_dist,
        "source_distance": src_dist,
        "latency_ms": latency_ms,
        "error": None,
    }


"""
Logic for compute_summary_and_report():
1. Separate results into unique base runs (gadgets + traps) and duplicate runs.
2. Compute binary Gatekeeper 2x2 Confusion Matrix (TP, TN, FP, FN) + Precision/Recall/F1.
3. Break down Pass 1 misses caught by Pass 2, fast-exit trap count, and trap_real vs trap_fake catch rates.
4. Compute 6-class Category Confusion Matrix + per-class accuracy on real gadgets.
5. Compute pHash duplicate shield metrics + P50/Mean/P95 latencies, then format BENCHMARK_REPORT.md.
"""
def compute_summary_and_report(results: list[dict]) -> tuple[dict, str]:
    """Compute evaluation metrics and generate a clean Markdown report."""
    unique_items = [r for r in results if r["group"] != "duplicate" and r.get("error") is None]
    dup_items = [r for r in results if r["group"] == "duplicate"]
    errors = [r for r in results if r.get("error") is not None]

    tp = sum(1 for r in unique_items if r["expected_ewaste"] and r["predicted_ewaste"])
    tn = sum(1 for r in unique_items if (not r["expected_ewaste"]) and (not r["predicted_ewaste"]))
    fp = sum(1 for r in unique_items if (not r["expected_ewaste"]) and r["predicted_ewaste"])
    fn = sum(1 for r in unique_items if r["expected_ewaste"] and (not r["predicted_ewaste"]))

    total_u = max(len(unique_items), 1)
    accuracy = (tp + tn) / total_u
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    trap_catch_rate = tn / (tn + fp) if (tn + fp) else 0.0

    trap_real = [r for r in unique_items if r["group"] == "trap_real"]
    trap_fake = [r for r in unique_items if r["group"] == "trap_fake"]
    trap_real_caught = sum(1 for r in trap_real if not r["predicted_ewaste"])
    trap_fake_caught = sum(1 for r in trap_fake if not r["predicted_ewaste"])

    pass1_traps_fooled_pass2_saved = sum(
        1
        for r in unique_items
        if (not r["expected_ewaste"]) and (r["pass1_is_ewaste"] is True) and (not r["predicted_ewaste"])
    )
    fast_exits = sum(1 for r in unique_items if r.get("skipped_pass2") and not r.get("duplicate_blocked"))

    gadgets = [r for r in unique_items if r["group"] == "gadget"]
    cat_correct_all = sum(1 for r in gadgets if r["predicted_category"] == r["expected_category"])
    accepted_gadgets = [r for r in gadgets if r["predicted_ewaste"]]
    cat_correct_accepted = sum(1 for r in accepted_gadgets if r["predicted_category"] == r["expected_category"])

    per_class = {}
    cat_matrix: dict[str, Counter] = defaultdict(Counter)
    for cat in CATEGORIES:
        cls_items = [r for r in gadgets if r["expected_category"] == cat]
        cls_acc = [r for r in cls_items if r["predicted_ewaste"]]
        cls_cat_ok = sum(1 for r in cls_items if r["predicted_category"] == cat)
        for r in cls_items:
            pred_label = r["predicted_category"] if r["predicted_ewaste"] else "REJECTED"
            cat_matrix[cat][pred_label] += 1
        per_class[cat] = {
            "total": len(cls_items),
            "accepted": len(cls_acc),
            "category_correct": cls_cat_ok,
        }

    false_dup_blocks = sum(1 for r in unique_items if r.get("duplicate_blocked"))
    dup_caught = sum(1 for r in dup_items if r.get("duplicate_blocked"))
    dup_dists = [r["source_distance"] for r in dup_items if r.get("source_distance") is not None]

    latencies = sorted(r["latency_ms"] for r in unique_items if r.get("latency_ms") is not None)
    mean_ms = round(statistics.mean(latencies)) if latencies else 0
    p50_ms = round(statistics.median(latencies)) if latencies else 0
    p95_ms = round(latencies[min(len(latencies) - 1, int(len(latencies) * 0.95))]) if latencies else 0

    mismatches = [
        r
        for r in unique_items
        if (r["predicted_ewaste"] != r["expected_ewaste"])
        or (r["expected_ewaste"] and r["predicted_category"] != r["expected_category"])
    ]

    summary = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "models": {"pass1": _get_fast_gemini_model(), "pass2": _get_gemini_model()},
        "total_items": len(results),
        "unique_evaluated": len(unique_items),
        "errors": len(errors),
        "binary_confusion_matrix": {"TP": tp, "TN": tn, "FP": fp, "FN": fn},
        "gatekeeper_metrics": {
            "accuracy": round(accuracy, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "trap_catch_rate": round(trap_catch_rate, 4),
            "trap_real_caught": f"{trap_real_caught}/{len(trap_real)}",
            "trap_fake_caught": f"{trap_fake_caught}/{len(trap_fake)}",
            "pass2_rescued_traps": pass1_traps_fooled_pass2_saved,
            "fast_exit_1call_traps": fast_exits,
        },
        "category_metrics": {
            "overall_category_accuracy_60": round(cat_correct_all / max(len(gadgets), 1), 4),
            "accepted_category_accuracy": round(cat_correct_accepted / max(len(accepted_gadgets), 1), 4),
            "per_class": per_class,
        },
        "phash_metrics": {
            "false_blocks_on_unique": false_dup_blocks,
            "duplicates_caught": f"{dup_caught}/{len(dup_items)}",
            "duplicate_catch_rate": round(dup_caught / max(len(dup_items), 1), 4),
            "avg_hamming_distance": round(statistics.mean(dup_dists), 2) if dup_dists else None,
            "max_hamming_distance": max(dup_dists) if dup_dists else None,
        },
        "latency_ms": {"mean": mean_ms, "p50": p50_ms, "p95": p95_ms},
    }

    lines = [
        "# E-Reclaim Day 10 — Vision AI & Fraud-Shield Benchmark Report",
        "",
        f"- **Run Date (UTC):** {summary['timestamp_utc']}",
        f"- **Models:** Pass 1 = `{summary['models']['pass1']}` | Pass 2 Verifier = `{summary['models']['pass2']}`",
        f"- **Dataset Size:** **{len(results)} images** (`{len(gadgets)}` real gadgets across 6 classes + `{len(trap_real)}` physical traps + `{len(trap_fake)}` fake/3D renders + `{len(dup_items)}` cropped/tweaked duplicates)",
        "",
        "## 1. Gatekeeper Summary Scorecard",
        "",
        "| Metric | Result | Notes |",
        "| :--- | :--- | :--- |",
        f"| **Gatekeeper Accuracy (E-Waste vs. Trap)** | **{accuracy*100:.1f}%** ({tp+tn}/{len(unique_items)}) | Binary accept/reject across all unique images |",
        f"| **Precision (Accepted = Genuine E-Waste)** | **{precision*100:.1f}%** | TP={tp}, FP={fp} |",
        f"| **Recall (Real Gadgets Accepted)** | **{recall*100:.1f}%** | TP={tp}, FN={fn} |",
        f"| **F1 Score** | **{f1*100:.1f}%** | Balanced gatekeeper score |",
        f"| **Trap Catch Rate (All Traps)** | **{trap_catch_rate*100:.1f}%** ({tn}/{len(trap_real)+len(trap_fake)}) | Real traps: **{trap_real_caught}/{len(trap_real)}** · Fake/3D renders: **{trap_fake_caught}/{len(trap_fake)}** |",
        f"| **Pass 2 Rescued Traps** | **{pass1_traps_fooled_pass2_saved}** | Traps Pass 1 missed (`is_ewaste=True`) that Pass 2 overrode & blocked |",
        f"| **1-Call Fast-Exit Traps** | **{fast_exits}** | Rejected immediately by `flash-lite` without needing Pass 2 |",
        f"| **Category Accuracy (All 60 Gadgets)** | **{cat_correct_all/max(len(gadgets),1)*100:.1f}%** ({cat_correct_all}/{len(gadgets)}) | Among accepted gadgets: **{cat_correct_accepted}/{len(accepted_gadgets)}** ({cat_correct_accepted/max(len(accepted_gadgets),1)*100:.1f}%) |",
        f"| **`pHash` Duplicate Catch Rate** | **{dup_caught/max(len(dup_items),1)*100:.1f}%** ({dup_caught}/{len(dup_items)}) | False blocks on 85 distinct photos: **{false_dup_blocks}** · Avg Hamming dist: **{summary['phash_metrics']['avg_hamming_distance']}** bits |",
        f"| **Vision Pipeline Latency** | **P50: {p50_ms} ms** · Mean: {mean_ms} ms · P95: {p95_ms} ms | Local `pHash` duplicate check runs in <5 ms |",
        "",
        "## 2. Binary Confusion Matrix (Unique Images: Real E-Waste vs. Trap)",
        "",
        "| Actual \\ Predicted | Predicted **ASSESSED** (E-Waste) | Predicted **REJECTED** (Trap) |",
        "| :--- | :---: | :---: |",
        f"| **Actual Real E-Waste (`{len(gadgets)}`)** | **{tp}** (TP) | **{fn}** (FN) |",
        f"| **Actual Trap (`{len(trap_real)+len(trap_fake)}`)** | **{fp}** (FP) | **{tn}** (TN) |",
        "",
        "## 3. 6-Class Category Breakdown (60 Real Gadgets)",
        "",
        "| True Class | Total | Accepted | Exact Category Match | Predictions Breakdown |",
        "| :--- | :---: | :---: | :---: | :--- |",
    ]
    for cat in CATEGORIES:
        info = per_class[cat]
        preds_str = ", ".join(f"{k}:{v}" for k, v in sorted(cat_matrix[cat].items()))
        lines.append(f"| `{cat}` | {info['total']} | {info['accepted']} | **{info['category_correct']}/{info['total']}** | {preds_str} |")

    lines.extend(["", "## 4. Errors & Edge Cases Inspected", ""])
    if not mismatches:
        lines.append("Zero misclassifications or false rejections across all evaluated unique images!")
    else:
        lines.append("| File | Group | Expected | Predicted | Reason |")
        lines.append("| :--- | :--- | :--- | :--- | :--- |")
        for m in mismatches:
            exp = m["expected_category"] if m["expected_ewaste"] else "REJECTED"
            pred = m["predicted_category"] if m["predicted_ewaste"] else "REJECTED"
            lines.append(f"| `{m['rel_path']}` | `{m['group']}` | `{exp}` | `{pred}` | {m['reason']} |")

    if errors:
        lines.extend(["", f"### API / Runtime Errors ({len(errors)})", ""])
        for err in errors:
            lines.append(f"- `{err['rel_path']}`: {err['error']}")

    return summary, "\n".join(lines) + "\n"


def run_benchmark(delay_sec: float = 0.4, limit: int | None = None, resume: bool = False) -> None:
    """Execute the Day 10 benchmark on labels.json and write results + Markdown report."""
    labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
    unique_labels = [x for x in labels if x["group"] != "duplicate"]
    dup_labels = [x for x in labels if x["group"] == "duplicate"]
    if limit is not None:
        unique_labels = unique_labels[:limit]
        # Keep only duplicates whose source was actually run in this slice
        run_rels = {x["rel_path"] for x in unique_labels}
        dup_labels = [d for d in dup_labels if d.get("expected_duplicate_of") in run_rels]

    existing_by_path: dict[str, dict] = {}
    if resume and RESULTS_PATH.exists():
        prev = json.loads(RESULTS_PATH.read_text(encoding="utf-8"))
        for r in prev.get("items", []):
            if r.get("error") is None:
                existing_by_path[r["rel_path"]] = r

    client = _get_gemini_client()
    results: list[dict] = []
    seen_phashes: list[tuple[str, str]] = []
    source_hash_map: dict[str, str] = {}

    print(f"Running Day 10 benchmark: {len(unique_labels)} unique images + {len(dup_labels)} duplicates (delay={delay_sec}s)...")
    for idx, item in enumerate(unique_labels, start=1):
        if item["rel_path"] in existing_by_path:
            res = existing_by_path[item["rel_path"]]
        else:
            res = _evaluate_unique_item(client, item, seen_phashes)
            if delay_sec > 0 and idx < len(unique_labels):
                time.sleep(delay_sec)

        results.append(res)
        if res.get("image_phash"):
            source_hash_map[item["rel_path"]] = res["image_phash"]
            if res.get("predicted_ewaste") and not res.get("duplicate_blocked"):
                seen_phashes.append((item["id"], res["image_phash"]))

        status_tag = "OK" if (res.get("predicted_ewaste") == item["expected_ewaste"] and (not item["expected_ewaste"] or res.get("predicted_category") == item["expected_category"])) else "MISS"
        print(f"[{idx:02d}/{len(unique_labels)}] {item['rel_path']:28s} -> ewaste={res.get('predicted_ewaste')} cat={res.get('predicted_category')} ({res.get('latency_ms')}ms) [{status_tag}]")

        if idx % 5 == 0:
            RESULTS_PATH.write_text(json.dumps({"items": results}, indent=2), encoding="utf-8")

    # Ensure every duplicate source hash is known even if source was rejected by AI
    for d in dup_labels:
        src_rel = d.get("expected_duplicate_of")
        if src_rel and src_rel in source_hash_map:
            src_id = Path(src_rel).stem
            if not any(sid == src_id for sid, _ in seen_phashes):
                seen_phashes.append((src_id, source_hash_map[src_rel]))

    print(f"\nChecking {len(dup_labels)} duplicate variants locally via pHash...")
    for idx, d in enumerate(dup_labels, start=1):
        d_res = _evaluate_duplicate_item(d, seen_phashes, source_hash_map)
        results.append(d_res)
        print(f"[DUP {idx:02d}/{len(dup_labels)}] {d['rel_path']:34s} -> blocked={d_res['duplicate_blocked']} (matched={d_res['matched_id']}, src_dist={d_res['source_distance']})")

    summary, report_md = compute_summary_and_report(results)
    RESULTS_PATH.write_text(json.dumps({"summary": summary, "items": results}, indent=2), encoding="utf-8")
    REPORT_PATH.write_text(report_md, encoding="utf-8")
    print("\n" + report_md)
    print(f"Saved raw results -> {RESULTS_PATH}")
    print(f"Saved Markdown report -> {REPORT_PATH}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run Day 10 E-Reclaim Vision & pHash benchmark.")
    parser.add_argument("--delay", type=float, default=0.4, help="Seconds to sleep between Gemini API items")
    parser.add_argument("--limit", type=int, default=None, help="Limit unique images for a quick smoke test")
    parser.add_argument("--resume", action="store_true", help="Reuse non-errored items from existing results.json")
    args = parser.parse_args()
    run_benchmark(delay_sec=args.delay, limit=args.limit, resume=args.resume)

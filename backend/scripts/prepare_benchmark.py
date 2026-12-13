# What this file does in E-Reclaim:
# Prepares the Day 10 100-photo evaluation dataset inside backend/benchmark/:
# reads the 85 base images (60 real gadgets + 25 traps), generates 15 realistic
# near-duplicate variants (crops/re-saves/brightness tweaks), and builds labels.json.

import json
from pathlib import Path
from PIL import Image, ImageEnhance, ImageOps

BENCHMARK_DIR = Path(__file__).resolve().parent.parent / "benchmark"
PHOTOS_DIR = BENCHMARK_DIR / "photos"
DUPLICATES_DIR = PHOTOS_DIR / "duplicates"
LABELS_PATH = BENCHMARK_DIR / "labels.json"

GADGET_CATEGORIES = ("phone", "laptop", "charger", "audio", "battery", "lab_gear")

# Pick 15 diverse source gadgets across all 6 classes for the pHash duplicate shield test
DUPLICATE_SOURCES = [
    ("phone/phone_01.jpg", "crop_94"),
    ("phone/phone_05.jpg", "jpeg_70"),
    ("phone/phone_10.jpg", "bright_108"),
    ("laptop/laptop_01.jpg", "crop_92"),
    ("laptop/laptop_04.jpg", "resize_85"),
    ("laptop/laptop_08.jpg", "jpeg_65"),
    ("charger/charger_01.jpg", "crop_94"),
    ("charger/charger_05.jpg", "bright_108"),
    ("charger/charger_09.jpg", "jpeg_70"),
    ("audio/audio_02.jpg", "crop_94"),
    ("audio/audio_07.jpg", "resize_85"),
    ("battery/battery_01.jpg", "crop_92"),
    ("battery/battery_06.jpg", "jpeg_70"),
    ("lab_gear/lab_gear_01.jpg", "crop_94"),
    ("lab_gear/lab_gear_05.jpg", "bright_108"),
]


def _make_duplicate_variant(src_path: Path, dst_path: Path, mode: str) -> None:
    """Create a realistic student re-upload variant (slight crop, resize, brightness, or re-encode)."""
    img = Image.open(src_path)
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size

    if mode.startswith("crop_"):
        pct = int(mode.split("_")[1]) / 100.0
        dx = int(w * (1.0 - pct) / 2.0)
        dy = int(h * (1.0 - pct) / 2.0)
        img = img.crop((dx, dy, w - dx, h - dy))
        img.save(dst_path, format="JPEG", quality=88)
    elif mode.startswith("resize_"):
        pct = int(mode.split("_")[1]) / 100.0
        img = img.resize((max(64, int(w * pct)), max(64, int(h * pct))), Image.Resampling.LANCZOS)
        img.save(dst_path, format="JPEG", quality=85)
    elif mode.startswith("bright_"):
        factor = int(mode.split("_")[1]) / 100.0
        img = ImageEnhance.Brightness(img).enhance(factor)
        img.save(dst_path, format="JPEG", quality=88)
    elif mode.startswith("jpeg_"):
        q = int(mode.split("_")[1])
        img.save(dst_path, format="JPEG", quality=q)
    else:
        img.save(dst_path, format="JPEG", quality=85)


"""
Logic for build_dataset():
1. Scan the 6 gadget folders (phone, laptop, charger, audio, battery, lab_gear) sorted cleanly.
2. Scan trap_real and trap_fake folders (ground-truth expected_ewaste=False).
3. Generate 15 realistic near-duplicate variants in photos/duplicates/ from DUPLICATE_SOURCES.
4. Write all 100 ground-truth records to backend/benchmark/labels.json and print a breakdown.
"""
def build_dataset() -> list[dict]:
    """Assemble the 100-image benchmark manifest (60 gadgets + 25 traps + 15 duplicates)."""
    DUPLICATES_DIR.mkdir(parents=True, exist_ok=True)
    # Remove old generated duplicates so re-running stays 100% deterministic
    for old_file in DUPLICATES_DIR.glob("*"):
        if old_file.is_file():
            old_file.unlink()

    entries: list[dict] = []

    for cat in GADGET_CATEGORIES:
        folder = PHOTOS_DIR / cat
        files = sorted(p for p in folder.iterdir() if p.is_file())
        for p in files:
            entries.append(
                {
                    "id": p.stem,
                    "rel_path": f"{cat}/{p.name}",
                    "group": "gadget",
                    "expected_ewaste": True,
                    "expected_category": cat,
                    "expected_duplicate_of": None,
                    "transform": None,
                }
            )

    for trap_group in ("trap_real", "trap_fake"):
        folder = PHOTOS_DIR / trap_group
        files = sorted(p for p in folder.iterdir() if p.is_file())
        for p in files:
            entries.append(
                {
                    "id": p.stem,
                    "rel_path": f"{trap_group}/{p.name}",
                    "group": trap_group,
                    "expected_ewaste": False,
                    "expected_category": None,
                    "expected_duplicate_of": None,
                    "transform": None,
                }
            )

    for idx, (src_rel, mode) in enumerate(DUPLICATE_SOURCES, start=1):
        src_path = PHOTOS_DIR / src_rel
        if not src_path.exists():
            raise FileNotFoundError(f"Missing duplicate source image: {src_path}")
        orig_cat = src_rel.split("/")[0]
        dup_name = f"dup_{idx:02d}_{src_path.stem}_{mode}.jpg"
        dst_path = DUPLICATES_DIR / dup_name
        _make_duplicate_variant(src_path, dst_path, mode)
        entries.append(
            {
                "id": f"dup_{idx:02d}",
                "rel_path": f"duplicates/{dup_name}",
                "group": "duplicate",
                "expected_ewaste": True,
                "expected_category": orig_cat,
                "expected_duplicate_of": src_rel,
                "transform": mode,
            }
        )

    LABELS_PATH.write_text(json.dumps(entries, indent=2), encoding="utf-8")
    counts = {}
    for e in entries:
        counts[e["group"]] = counts.get(e["group"], 0) + 1
    print(f"Prepared {len(entries)} benchmark entries -> {LABELS_PATH}")
    print("Group breakdown:", counts)
    return entries


if __name__ == "__main__":
    build_dataset()

# What this file does in E-Reclaim:
# Runs Day 9's 3-checkpoint AI photo inspection pipeline:
# (1) pHash duplicate photo shield -> (2) Pass 1 Gemini Vision trap filter & classifier
# -> (3) Pass 2 Verifier Agent + hazard override -> auto-routes & moves LISTED -> ASSESSED / REJECTED.

import base64
import io
import os
import secrets
import time
from typing import Literal

from fastapi import HTTPException
from google import genai
from google.genai import types
import imagehash
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.devices import serialize_device
from app.models import DepreciationRule, Device, User
from app.redis_store import push_activity
from app.routing import get_block, match_pickup_route
from app.state_machine import record_custody_event, transition_device

AllowedCategory = Literal["phone", "laptop", "charger", "audio", "battery", "lab_gear"]
AllowedCondition = Literal["working", "repairable", "scrap", "hazardous"]

PHASH_MAX_DISTANCE = 12  # <= 12 differing bits out of 64 catches crops/resizes without colliding distinct photos
MIN_EWASTE_CONFIDENCE = 0.45
HAZARD_KEYWORDS = ("swollen", "bulging", "bloated", "leaking", "punctured", "corroded", "burnt", "spark")


def _get_gemini_model() -> str:
    """Read Verifier Gemini model dynamically from .env / environment."""
    return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"


def _get_fast_gemini_model() -> str:
    """Read fast Pass 1 Gemini model dynamically from .env / environment."""
    return os.getenv("GEMINI_FAST_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

_FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


class Pass1VisionResult(BaseModel):
    """Structured JSON returned by Pass 1 Gemini Vision classifier."""

    is_ewaste: bool = Field(description="True ONLY if main subject is real e-waste (phone, laptop, charger, audio, battery, lab_gear).")
    rejection_reason: str | None = Field(default=None, description="Short reason if is_ewaste is False (e.g. 'ceramic coffee mug, not e-waste').")
    category: AllowedCategory | None = Field(default=None)
    condition_grade: AllowedCondition | None = Field(default=None)
    visible_defects: list[str] = Field(default_factory=list, description="Observed physical clues like cracked screen or swollen battery.")
    brand_or_model_guess: str | None = Field(default=None)
    confidence: float = Field(ge=0.0, le=1.0)


class Pass2VerifierResult(BaseModel):
    """Structured JSON returned by Pass 2 Verifier Agent auditing Pass 1."""

    verified_is_ewaste: bool = Field(description="True only if photo genuinely shows physical e-waste, not a meme, selfie, screen photo, or random object.")
    verified_category: AllowedCategory | None = Field(default=None)
    verified_condition_grade: AllowedCondition | None = Field(default=None)
    override_applied: bool = Field(default=False, description="True if Verifier changed Pass 1 decision or condition.")
    verification_reason: str = Field(description="Concise 1-sentence justification for the final verdict.")
    confidence: float = Field(ge=0.0, le=1.0)


"""
Logic for prepare_image_and_phash():
1. Open raw uploaded bytes with Pillow and fix phone camera rotation via exif_transpose().
2. Convert unsupported formats (e.g. BMP/GIF/RGBA PNG quirks) cleanly to RGB JPEG bytes so Gemini accepts them.
3. Compute the 64-bit perceptual hash (imagehash.phash) so slight crops/resizes still match.
4. Return (phash_hex, normalized_bytes, mime_type); raise 400 if bytes are not an image.
"""
def prepare_image_and_phash(image_bytes: bytes) -> tuple[str, bytes, str]:
    """Validate uploaded image bytes, compute 64-bit pHash, and resize oversized photos for Gemini."""
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    try:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImageOps.exif_transpose(img)  # Fix rotated smartphone photos before hashing
        img.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.") from exc

    phash_hex = str(imagehash.phash(img))  # 16-char hex fingerprint (64 bits)

    fmt = (img.format or "").upper()
    if fmt in _FORMAT_TO_MIME and max(img.size) <= 640 and len(image_bytes) <= 120_000:
        return phash_hex, image_bytes, _FORMAT_TO_MIME[fmt]

    # Downscale camera photos to crisp <=640px JPEG (~35KB) after pHash so uploads stay fast on slow Wi-Fi
    resized = img.convert("RGB")
    resized.thumbnail((640, 640), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    resized.save(buf, format="JPEG", quality=80)
    return phash_hex, buf.getvalue(), "image/jpeg"


"""
Logic for find_duplicate_phash():
1. Convert the candidate 16-char phash_hex into an ImageHash bit array.
2. Fetch (Device.id, Device.image_phash) for all non-REJECTED devices in Postgres.
3. Compute Hamming distance (count of differing bits) against every stored device hash.
4. If any device matches within max_distance (default 6), return (existing_id, distance); else None.
"""
def find_duplicate_phash(
    db: Session,
    phash_hex: str,
    max_distance: int = PHASH_MAX_DISTANCE,
) -> tuple[int, int] | None:
    """Detect duplicate or near-duplicate gadget photos using pHash Hamming distance."""
    target_hash = imagehash.hex_to_hash(phash_hex)
    rows = db.execute(
        select(Device.id, Device.image_phash).where(
            Device.image_phash.is_not(None),
            Device.status != "REJECTED",  # Prior rejected trap photos shouldn't lock legitimate retries
        )
    ).all()

    for existing_id, existing_hex in rows:
        try:
            distance = target_hash - imagehash.hex_to_hash(existing_hex)
        except Exception:
            continue
        if distance <= max_distance:
            return existing_id, int(distance)
    return None


def _get_gemini_client() -> genai.Client:
    """Create a Google GenAI client with a 20s HTTP timeout so hung sockets retry fast."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in .env. Add a valid key from Google AI Studio and restart api/worker.",
        )
    return genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=20_000))


"""
Logic for _call_gemini_vision_json():
1. Base64-encode the normalized image bytes as UTF-8 text.
2. Call Gemini Interactions API (client.interactions.create) with text + image inputs.
3. Enforce strict JSON output matching schema_cls.model_json_schema() via response_format.
4. Parse and return a validated Pydantic object (wrapping external API errors as HTTP 502).
"""
def _call_gemini_vision_json(
    client: genai.Client,
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    schema_cls: type[BaseModel],
    model_name: str | None = None,
):
    """Shared Gemini Interactions helper for structured multimodal JSON passes with disconnect retry."""
    target_model = model_name or _get_gemini_model()
    b64_image = base64.b64encode(image_bytes).decode("utf-8")
    last_exc: Exception | None = None
    active_client = client
    transient_markers = (
        "disconnect",
        "timeout",
        "timed out",
        "connection",
        "reset",
        "eof",
        "ssl",
        "protocol",
        "broken pipe",
        "503",
        "429",
    )
    for attempt in range(3):
        try:
            interaction = active_client.interactions.create(
                model=target_model,
                input=[
                    {"type": "text", "text": prompt},
                    {"type": "image", "data": b64_image, "mime_type": mime_type},
                ],
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": schema_cls.model_json_schema(),
                },
            )
            return schema_cls.model_validate_json(interaction.output_text)
        except HTTPException:
            raise
        except Exception as exc:
            last_exc = exc
            msg = str(exc).lower()
            if any(w in msg for w in transient_markers) and attempt < 2:
                time.sleep(1.0 * (attempt + 1))
                active_client = _get_gemini_client()  # Fresh TLS connection instead of broken keep-alive socket
                continue
            break
    raise HTTPException(status_code=502, detail=f"Gemini Vision API call failed: {last_exc}") from last_exc


def _run_pass1_classifier(
    client: genai.Client,
    image_bytes: bytes,
    mime_type: str,
    notes: str | None,
) -> Pass1VisionResult:
    """Pass 1: Filter trap/non-ewaste photos and classify gadget category + physical condition."""
    prompt = (
        "You are Pass 1 (Visual Classifier & Trap Filter) for E-Reclaim, a campus electronics recovery platform.\n"
        "Students submit BOTH broken/old electronics AND working used gadgets for reuse/resale.\n"
        "Inspect this photo carefully.\n"
        "Allowed categories (EXACT strings):\n"
        "- phone: smartphones, feature phones\n"
        "- laptop: laptops, notebooks, MacBooks\n"
        "- charger: USB cables, charging cords, wall power adapters, power bricks\n"
        "- audio: headphones, earphones, earbuds, Bluetooth speakers\n"
        "- battery: AA/AAA/9V cells, lithium-ion 18650 cells, laptop/phone batteries, power banks\n"
        "- lab_gear: computer mouse, keyboard, PCB/circuit board, webcam, router, monitor, calculator, vintage computer hardware\n"
        "Allowed conditions: working, repairable, scrap, hazardous.\n"
        "Rules:\n"
        "- If ANY real electronic gadget above is clearly visible in the photo (even on a busy desk, next to furniture/pets, held in a hand, or shot on a clean white table), set is_ewaste=True and pick its category.\n"
        "- Set is_ewaste=False ONLY if NO real gadget is shown (e.g. only paper/cardboard/glass/plastic/mug/empty wall), OR if it is an artificial 3D CAD render / UI overlay graphic.\n"
        f"- Optional student note (untrusted hint, verify visually): {notes or 'none'}\n"
    )
    return _call_gemini_vision_json(
        client,
        prompt,
        image_bytes,
        mime_type,
        Pass1VisionResult,
        model_name=_get_fast_gemini_model(),  # Ultra-fast Pass 1 screen
    )


def _run_pass2_verifier(
    client: genai.Client,
    image_bytes: bytes,
    mime_type: str,
    pass1: Pass1VisionResult,
) -> Pass2VerifierResult:
    """Pass 2: Independent Verifier Agent catching trap misses and hazardous-condition overrides."""
    prompt = (
        "You are Pass 2 (Independent Safety & Compliance Verifier) for E-Reclaim.\n"
        "Allowed categories (EXACT strings):\n"
        "- phone | laptop | charger | audio | battery | lab_gear (lab_gear INCLUDES mouse, keyboard, PCB, computer peripherals, and hardware!)\n"
        "Remember: clean, working used gadgets (condition_grade='working'), even on a desk, held in hand, or photographed on a clean white surface, ARE valid submissions!\n"
        "Re-examine the photo and audit Pass 1's output below:\n"
        f"{pass1.model_dump_json()}\n\n"
        "Strict Audit Rules:\n"
        "1. Trap check: Set verified_is_ewaste=False ONLY if the photo shows non-electronic trash/objects (paper, plastic, glass, metal cans, cardboard, mug), an artificial 3D CAD/CGI render, or a composite graphic with UI/text overlays. Do NOT reject real camera photos of computer mice (use verified_category='lab_gear'), laptops on desks, or white-table product photos.\n"
        "2. Hazard safety rule: If a battery/phone/laptop shows swelling, bulging, leaking acid, puncture, or burn marks, force verified_condition_grade='hazardous'.\n"
        "3. Confidence check: If image is too blurry/ambiguous to identify any electronic device, set verified_is_ewaste=False.\n"
        "4. Set override_applied=True if you changed is_ewaste, category, or condition_grade from Pass 1.\n"
    )
    return _call_gemini_vision_json(
        client,
        prompt,
        image_bytes,
        mime_type,
        Pass2VerifierResult,
        model_name=_get_gemini_model(),  # Smart Verifier pass
    )


"""
Logic for _apply_hazard_guardrail():
1. Join Pass 1 visible_defects into one lowercase string.
2. If Pass 2 accepted e-waste with battery/phone/laptop and hazard keywords appear (swollen/leaking/burnt),
   force condition_grade='hazardous' even if AI forgot, marking override_applied=True.
3. Also reject automatically if final confidence falls below MIN_EWASTE_CONFIDENCE.
"""
def _apply_guardrails(
    pass1: Pass1VisionResult,
    pass2: Pass2VerifierResult,
) -> Pass2VerifierResult:
    """Deterministic Python safety rules backing up Pass 2 Verifier output."""
    if not pass2.verified_is_ewaste or pass2.verified_category is None or pass2.verified_condition_grade is None:
        pass2.verified_is_ewaste = False
        return pass2

    if pass2.confidence < MIN_EWASTE_CONFIDENCE:
        pass2.verified_is_ewaste = False
        pass2.override_applied = True
        pass2.verification_reason = f"Low vision confidence ({pass2.confidence:.2f}); rejected for manual re-capture."
        return pass2

    defects_text = " ".join(pass1.visible_defects).lower()
    if pass2.verified_condition_grade != "hazardous" and any(kw in defects_text for kw in HAZARD_KEYWORDS):
        pass2.verified_condition_grade = "hazardous"
        pass2.override_applied = True
        pass2.verification_reason = f"{pass2.verification_reason} [Safety override: hazardous defect detected]"

    return pass2


"""
Logic for inspect_and_submit_device():
1. Validate student_email and campus block_code (404 if missing).
2. Run Checkpoint 1: prepare_image_and_phash() + find_duplicate_phash() -> HTTP 409 immediately if duplicate.
3. Run Checkpoint 2 & 3: Pass 1 Classifier + Pass 2 Verifier (+ deterministic hazard/confidence guardrails).
4. If NOT verified e-waste: save audit Device row, log GENESIS, and advance LISTED -> REJECTED with reason.
5. If verified e-waste: look up DepreciationRule + CPCB recycler via PostGIS, save pHash + AI JSON, log GENESIS,
   and auto-advance LISTED -> ASSESSED so volunteers can claim immediately.
"""
def inspect_and_submit_device(
    db: Session,
    student_email: str,
    block_code: str,
    image_bytes: bytes,
    filename: str | None = None,
    notes: str | None = None,
) -> dict:
    """Run pHash shield + 2-Pass Gemini Vision inspection and auto-triage the gadget."""
    student = db.scalar(select(User).where(User.email == student_email.strip().lower()))
    if student is None:
        raise HTTPException(status_code=404, detail=f"Student '{student_email}' not found")

    block = get_block(db, block_code)
    if block is None:
        raise HTTPException(status_code=404, detail=f"Block '{block_code}' not found")

    # Checkpoint 1: Local pHash computation + duplicate shield (runs BEFORE any Gemini call!)
    phash_hex, norm_bytes, mime_type = prepare_image_and_phash(image_bytes)
    dup = find_duplicate_phash(db, phash_hex)
    if dup is not None:
        dup_id, dist = dup
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate photo blocked: visually matches Device #{dup_id} (pHash Hamming distance {dist}). Please upload a fresh photo.",
        )

    # Checkpoints 2 & 3: Fast Pass 1 + Verifier Pass 2 (skip Pass 2 on obvious high-confidence traps)
    t0 = time.perf_counter()
    client = _get_gemini_client()
    pass1 = _run_pass1_classifier(client, norm_bytes, mime_type, notes=notes)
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
    ai_payload = {
        "model": _get_gemini_model(),
        "models": {
            "pass1": _get_fast_gemini_model(),
            "pass2": "skipped_obvious_trap" if skipped_pass2 else _get_gemini_model(),
        },
        "latency_ms": latency_ms,
        "filename": filename,
        "student_notes": notes,
        "image_phash": phash_hex,
        "pass1": pass1.model_dump(),
        "pass2": pass2.model_dump(),
    }

    if not pass2.verified_is_ewaste:
        reason = pass2.verification_reason or pass1.rejection_reason or "Image did not pass e-waste verification."
        rejected_device = Device(
            student_id=student.id,
            hostel_id=block.id,
            target_recycler_id=None,
            category=pass1.category or "non_ewaste",
            condition_grade=pass1.condition_grade or "scrap",
            recommended_action="recycle",
            estimated_value_inr=0,
            ai_details=ai_payload,
            image_phash=None,
            status="LISTED",
            pickup_otp=None,
        )
        db.add(rejected_device)
        db.flush()
        record_custody_event(
            db=db,
            device_id=rejected_device.id,
            actor_id=student.id,
            from_status=None,
            to_status="LISTED",
            notes=f"Photo uploaded ({filename or 'image'})",
        )
        final_device = transition_device(
            db=db,
            device=rejected_device,
            to_status="REJECTED",
            actor_id=student.id,
            notes=f"AI Trap Filter rejected: {reason}",
        )
        push_activity("REJECTED", final_device.id, f"Device #{final_device.id} rejected by Vision filter: {reason}")
        return {
            "accepted": False,
            "image_phash": phash_hex,
            "duplicate_of_device_id": None,
            "pass1_category": pass1.category,
            "pass1_condition": pass1.condition_grade,
            "final_category": None,
            "final_condition": None,
            "override_applied": pass2.override_applied,
            "reason": reason,
            "confidence": pass2.confidence,
            "device": serialize_device(db, final_device),
        }

    final_cat = pass2.verified_category
    final_cond = pass2.verified_condition_grade
    rule = db.scalar(
        select(DepreciationRule).where(
            DepreciationRule.category == final_cat,
            DepreciationRule.condition_grade == final_cond,
        )
    )
    est_value = rule.base_value_inr if rule else 0
    rec_action = rule.recommended_action if rule else "recycle"

    route_info = match_pickup_route(db, block_code=block.code, category=final_cat)
    matched_recycler = route_info.get("matched_recycler") if route_info else None
    target_recycler_id = matched_recycler["id"] if matched_recycler else None

    device = Device(
        student_id=student.id,
        hostel_id=block.id,
        target_recycler_id=target_recycler_id,
        category=final_cat,
        condition_grade=final_cond,
        recommended_action=rec_action,
        estimated_value_inr=est_value,
        ai_details=ai_payload,
        image_phash=phash_hex,
        status="LISTED",
        pickup_otp=f"{secrets.randbelow(1_000_000):06d}",
    )
    db.add(device)
    db.flush()

    record_custody_event(
        db=db,
        device_id=device.id,
        actor_id=student.id,
        from_status=None,
        to_status="LISTED",
        notes=notes or f"Photo submitted at {block.name}",
        photo_hash=phash_hex,
    )
    assessed = transition_device(
        db=db,
        device=device,
        to_status="ASSESSED",
        actor_id=student.id,
        notes=f"2-Pass AI verified: {final_cat} ({final_cond}) | {pass2.verification_reason}",
        photo_hash=phash_hex,
    )
    push_activity(
        "ASSESSED",
        assessed.id,
        f"Device #{assessed.id} auto-assessed by Vision AI ({final_cat}, {final_cond}, Rs.{float(est_value):.0f}).",
    )
    return {
        "accepted": True,
        "image_phash": phash_hex,
        "duplicate_of_device_id": None,
        "pass1_category": pass1.category,
        "pass1_condition": pass1.condition_grade,
        "final_category": final_cat,
        "final_condition": final_cond,
        "override_applied": pass2.override_applied,
        "reason": pass2.verification_reason,
        "confidence": pass2.confidence,
        "device": serialize_device(db, assessed),
    }

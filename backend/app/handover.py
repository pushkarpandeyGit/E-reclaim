# What this file does in E-Reclaim:
# Handles physical handover proof (HMAC-signed QR codes + 6-digit OTP verification),
# recycler certification, and the public SHA-256 hash-chain tamper-detection verifier.

import hashlib
import hmac  # Cryptographic signature so nobody can forge a QR token without HANDOVER_SECRET
import io
import os
from fastapi import HTTPException
import qrcode  # Generates scannable QR PNG images
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.devices import get_device_or_404, serialize_device
from app.models import CampusLocation, CustodyEvent, Recycler, User
from app.redis_store import clear_escalation_state, clear_pickup_sla, push_activity
from app.schemas import CertifyRequest, PickupVerifyRequest
from app.state_machine import canonical_timestamp, compute_event_hash, transition_device

HANDOVER_SECRET = os.getenv("HANDOVER_SECRET", "reclaim_local_dev_hmac_secret_2026")


"""
Logic for sign_qr_token():
1. Build a raw string pairing device_id and the student's 6-digit pickup_otp ('1:482913').
2. Sign that message with HMAC-SHA256 using the server's private HANDOVER_SECRET.
3. Append the first 16 hex characters of the signature ('1:482913:9f4a...').
4. Return the compact signed token so anyone scanning the QR cannot forge or alter it.
"""
def sign_qr_token(device_id: int, otp: str) -> str:
    """Create an HMAC-signed handover token encoding device_id and 6-digit OTP."""
    msg = f"{device_id}:{otp}".encode("utf-8")
    sig = hmac.new(HANDOVER_SECRET.encode("utf-8"), msg, hashlib.sha256).hexdigest()[:16]
    return f"{device_id}:{otp}:{sig}"


"""
Logic for generate_qr_png():
1. Pass the signed QR token string to qrcode.make().
2. Render the QR image into an in-memory PNG byte buffer (BytesIO) instead of saving temp files.
3. Rewind buffer to byte 0 and return raw PNG bytes for FastAPI to stream straight to the browser.
"""
def generate_qr_png(token: str) -> bytes:
    """Render a signed handover token into PNG bytes."""
    img = qrcode.make(token)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


"""
Logic for get_device_qr_info():
1. Look up the Device by ID (or 404) and confirm it has a pickup_otp.
2. Build the signed token via sign_qr_token(device.id, device.pickup_otp).
3. Return both the raw token string and PNG bytes so endpoints can serve JSON or an image.
"""
def get_device_qr_info(db: Session, device_id: int) -> tuple[str, bytes]:
    """Return (signed_qr_token, png_bytes) for a listed/assigned gadget."""
    device = get_device_or_404(db, device_id)
    if not device.pickup_otp:
        raise HTTPException(status_code=400, detail=f"Device #{device_id} has no active pickup OTP.")
    token = sign_qr_token(device.id, device.pickup_otp)
    return token, generate_qr_png(token)


"""
Logic for verify_pickup_handover():
1. Fetch the Device (must be 'ASSIGNED') and the volunteer User (must be the assigned volunteer or admin).
2. Require either a matching 6-digit OTP or a valid HMAC-signed qr_token (constant-time compare_digest).
3. Reject mismatched OTP/QR or wrong volunteer immediately with HTTP 403 Forbidden.
4. Hash any handover note/proof into photo_hash and call transition_device() to move ASSIGNED -> PICKED_UP.
5. Return the updated DeviceOut dictionary.
"""
def verify_pickup_handover(db: Session, device_id: int, payload: PickupVerifyRequest) -> dict:
    """Verify student QR/OTP at pickup and advance ASSIGNED -> PICKED_UP."""
    device = get_device_or_404(db, device_id)
    actor = db.scalar(select(User).where(User.email == payload.volunteer_email.strip().lower()))
    if actor is None:
        raise HTTPException(status_code=404, detail=f"Volunteer '{payload.volunteer_email}' not found")

    if device.status != "ASSIGNED":
        raise HTTPException(
            status_code=409,
            detail=f"Device #{device_id} is '{device.status}', expected 'ASSIGNED' before pickup handover.",
        )

    if device.assigned_volunteer_id and actor.id != device.assigned_volunteer_id and actor.role != "admin":
        raise HTTPException(status_code=403, detail="Only the assigned volunteer can verify this pickup.")

    expected_token = sign_qr_token(device.id, device.pickup_otp or "")
    otp_ok = bool(payload.otp and device.pickup_otp and hmac.compare_digest(payload.otp.strip(), device.pickup_otp))
    qr_ok = bool(payload.qr_token and hmac.compare_digest(payload.qr_token.strip(), expected_token))
    if not (otp_ok or qr_ok):
        raise HTTPException(status_code=403, detail="Invalid pickup OTP or forged QR token.")

    proof_text = payload.proof_photo_ref or f"qr_verified_by:{actor.email}"
    proof_hash = hashlib.sha256(proof_text.encode("utf-8")).hexdigest()[:16]  # Short proof digest stored in custody log

    updated = transition_device(
        db=db,
        device=device,
        to_status="PICKED_UP",
        actor_id=actor.id,
        notes=payload.notes or f"Handover verified via {'QR' if qr_ok else 'OTP'}",
        photo_hash=proof_hash,
    )
    clear_pickup_sla(device.id)  # Stop SLA countdown in Redis now that pickup succeeded
    clear_escalation_state(device.id)  # Clean up any prior escalation skip-list for this device
    push_activity("PICKED_UP", device.id, f"Device #{device.id} picked up by {actor.name} (QR/OTP verified).")
    return serialize_device(db, updated)


"""
Logic for certify_device():
1. Fetch Device (must be 'AT_RECYCLER') and Actor (must have role 'recycler' or 'admin').
2. Look up the assigned CPCB recycler so its registration number is stamped into the final note.
3. Call transition_device() to seal AT_RECYCLER -> CERTIFIED in Postgres and custody_events.
4. Return the updated DeviceOut payload.
"""
def certify_device(db: Session, device_id: int, payload: CertifyRequest) -> dict:
    """Confirm final recycling/reuse disposition and lock device as CERTIFIED."""
    device = get_device_or_404(db, device_id)
    actor = db.scalar(select(User).where(User.email == payload.actor_email.strip().lower()))
    if actor is None:
        raise HTTPException(status_code=404, detail=f"Actor '{payload.actor_email}' not found")
    if actor.role not in ("recycler", "admin"):
        raise HTTPException(status_code=403, detail="Only a registered recycler or admin can issue a certificate.")
    if device.status != "AT_RECYCLER":
        raise HTTPException(
            status_code=409,
            detail=f"Device #{device_id} is '{device.status}', expected 'AT_RECYCLER' before certification.",
        )

    recycler = db.get(Recycler, device.target_recycler_id) if device.target_recycler_id else None
    cpcb_tag = f" | CPCB: {recycler.cpcb_reg_no}" if recycler else ""
    final_note = f"[{payload.disposition}] {payload.notes or 'Verified recovery'}{cpcb_tag}"

    updated = transition_device(
        db=db,
        device=device,
        to_status="CERTIFIED",
        actor_id=actor.id,
        notes=final_note,
    )
    push_activity("CERTIFIED", device.id, f"Device #{device.id} certified ({payload.disposition}).")
    return serialize_device(db, updated)


"""
Logic for verify_device_chain():
1. Fetch the Device, its campus block, CPCB recycler, and ALL CustodyEvent rows ordered oldest -> newest.
2. Start expected_prev = 'GENESIS' and walk every event row one by one.
3. Verify BOTH that ev.prev_hash == expected_prev AND recomputing compute_event_hash() matches ev.event_hash.
4. If any row fails, stop flagging integrity_status = 'TAMPERED' with exact broken event ID and reason.
5. If every row passes (and at least 1 event exists), return 'VERIFIED' along with full certificate details.
"""
def verify_device_chain(db: Session, device_id: int) -> dict:
    """Recompute the entire SHA-256 custody hash chain to detect any DB tampering."""
    device = get_device_or_404(db, device_id)
    block = db.get(CampusLocation, device.hostel_id)
    recycler = db.get(Recycler, device.target_recycler_id) if device.target_recycler_id else None
    events = db.scalars(
        select(CustodyEvent)
        .where(CustodyEvent.device_id == device.id)
        .order_by(CustodyEvent.id.asc())
    ).all()

    expected_prev = "GENESIS"
    tampered_event_id = None
    tamper_reason = None
    checked_events = []

    for ev in events:
        link_ok = ev.prev_hash == expected_prev
        recomputed = compute_event_hash(
            prev_hash=ev.prev_hash,
            device_id=ev.device_id,
            actor_id=ev.actor_id,
            from_status=ev.from_status,
            to_status=ev.to_status,
            timestamp_iso=canonical_timestamp(ev.created_at),
            notes=ev.notes,
            photo_hash=ev.photo_hash,
        )
        hash_ok = hmac.compare_digest(ev.event_hash, recomputed)
        row_valid = link_ok and hash_ok

        if not row_valid and tampered_event_id is None:
            tampered_event_id = ev.id
            if not link_ok:
                tamper_reason = f"Event #{ev.id} prev_hash does not match previous event_hash."
            else:
                tamper_reason = f"Event #{ev.id} data was modified after creation (SHA-256 mismatch)."

        checked_events.append(
            {
                "id": ev.id,
                "from_status": ev.from_status,
                "to_status": ev.to_status,
                "notes": ev.notes,
                "prev_hash": ev.prev_hash,
                "event_hash": ev.event_hash,
                "valid": row_valid,
                "created_at": ev.created_at,
            }
        )
        expected_prev = ev.event_hash

    integrity_status = "TAMPERED" if (tampered_event_id is not None or not events) else "VERIFIED"
    if not events and tamper_reason is None:
        tamper_reason = "No custody events recorded for this device."

    return {
        "device_id": device.id,
        "integrity_status": integrity_status,
        "certificate_issued": device.status == "CERTIFIED" and integrity_status == "VERIFIED",
        "device_status": device.status,
        "category": device.category,
        "condition_grade": device.condition_grade,
        "recommended_action": device.recommended_action,
        "block_name": block.name if block else None,
        "recycler_name": recycler.name if recycler else None,
        "cpcb_reg_no": recycler.cpcb_reg_no if recycler else None,
        "total_events": len(events),
        "tampered_event_id": tampered_event_id,
        "tamper_reason": tamper_reason,
        "events": checked_events,
    }

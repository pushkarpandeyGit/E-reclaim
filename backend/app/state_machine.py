# What this file does in E-Reclaim:
# Enforces the strict device Finite State Machine (FSM) with atomic Postgres updates
# (preventing illegal jumps or race conditions) and logs SHA-256 hash-chained custody events.

from datetime import datetime, timezone
import hashlib  # Computes SHA-256 tamper-evident hashes for custody_events
from fastapi import HTTPException  # Returns clean 409 Conflict when an invalid state jump is attempted
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import CustodyEvent, Device

# Allowed state transitions graph: keys = current state, values = legal next states
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "LISTED": {"ASSESSED", "REJECTED"},
    "ASSESSED": {"ASSIGNED", "REJECTED"},
    "ASSIGNED": {"PICKED_UP", "ASSESSED"},  # Assigned -> Assessed only when Escalation Agent reassigns a no-show
    "PICKED_UP": {"AT_RECYCLER"},
    "AT_RECYCLER": {"CERTIFIED"},
    "CERTIFIED": set(),  # Terminal state (no further changes allowed)
    "REJECTED": set(),   # Terminal state
}


"""
Logic for compute_event_hash():
1. Concatenate prev_hash, device_id, actor_id, from_status, to_status, timestamp, notes, and photo_hash with '|'.
2. Encode the combined string as UTF-8 bytes.
3. Compute the SHA-256 cryptographic digest so any later DB edit breaks the hash chain.
4. Return the 64-character hexadecimal hash string.
"""
def compute_event_hash(
    prev_hash: str,
    device_id: int,
    actor_id: int,
    from_status: str | None,
    to_status: str,
    timestamp_iso: str,
    notes: str | None = None,
    photo_hash: str | None = None,
) -> str:
    """Compute a deterministic SHA-256 seal chaining this custody event to the previous one."""
    payload = "|".join([
        prev_hash,
        str(device_id),
        str(actor_id),
        from_status or "",
        to_status,
        timestamp_iso,
        notes or "",
        photo_hash or "",
    ])
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def canonical_timestamp(ts: datetime) -> str:
    """Format a datetime deterministically (UTC, whole seconds) so hashes match after DB round-trip."""
    return ts.astimezone(timezone.utc).replace(microsecond=0).isoformat()


"""
Logic for record_custody_event():
1. Query the latest CustodyEvent row for this device to get its event_hash (or 'GENESIS' if first event).
2. Capture the current UTC timestamp truncated to whole seconds so Postgres round-trips match identically.
3. Call compute_event_hash() linking prev_hash to the new event fields.
4. Insert the new append-only CustodyEvent row into the current DB session and flush it.
"""
def record_custody_event(
    db: Session,
    device_id: int,
    actor_id: int,
    from_status: str | None,
    to_status: str,
    notes: str | None = None,
    photo_hash: str | None = None,
) -> CustodyEvent:
    """Append one hash-chained custody event for a device without mutating earlier events."""
    last_hash = db.scalar(
        select(CustodyEvent.event_hash)
        .where(CustodyEvent.device_id == device_id)
        .order_by(CustodyEvent.id.desc())
        .limit(1)
    )
    prev_hash = last_hash or "GENESIS"  # First event on a device starts from 'GENESIS'
    now = datetime.now(timezone.utc).replace(microsecond=0)  # Deterministic precision for DB verification
    event_hash = compute_event_hash(
        prev_hash=prev_hash,
        device_id=device_id,
        actor_id=actor_id,
        from_status=from_status,
        to_status=to_status,
        timestamp_iso=canonical_timestamp(now),
        notes=notes,
        photo_hash=photo_hash,
    )
    event = CustodyEvent(
        device_id=device_id,
        actor_id=actor_id,
        from_status=from_status,
        to_status=to_status,
        notes=notes,
        photo_hash=photo_hash,
        prev_hash=prev_hash,
        event_hash=event_hash,
        created_at=now,
    )
    db.add(event)
    db.flush()
    return event


"""
Logic for transition_device():
1. Look up legal next states for device.status inside ALLOWED_TRANSITIONS.
2. Reject illegal transitions immediately with HTTP 409 Conflict (e.g. LISTED -> CERTIFIED).
3. Run an atomic conditional UPDATE (... WHERE id = device.id AND status = current_status) to stop race conditions.
4. If rowcount == 0, another request beat us to the transition, so raise HTTP 409 Conflict.
5. Append the new hash-chained CustodyEvent, commit the transaction, refresh device, and return it.
"""
def transition_device(
    db: Session,
    device: Device,
    to_status: str,
    actor_id: int,
    notes: str | None = None,
    photo_hash: str | None = None,
    assigned_volunteer_id: int | None = None,
) -> Device:
    """Safely move a device from its current status to to_status with atomic concurrency protection."""
    current_status = device.status
    allowed = ALLOWED_TRANSITIONS.get(current_status, set())
    if to_status not in allowed:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Illegal transition from '{current_status}' to '{to_status}'. "
                f"Allowed next states: {sorted(allowed) if allowed else 'none (terminal)'}"
            ),
        )

    values_to_update: dict = {
        "status": to_status,
        "updated_at": datetime.now(timezone.utc),
    }
    if assigned_volunteer_id is not None:
        values_to_update["assigned_volunteer_id"] = assigned_volunteer_id
    elif to_status == "ASSESSED" and current_status == "ASSIGNED":
        values_to_update["assigned_volunteer_id"] = None  # Clear volunteer when escalated/unassigned

    # Atomic optimistic lock: succeeds ONLY if status has not changed since we read it
    result = db.execute(
        update(Device)
        .where(Device.id == device.id, Device.status == current_status)
        .values(**values_to_update)
    )
    if result.rowcount == 0:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Concurrent update detected: device status changed before this transition completed.",
        )

    record_custody_event(
        db=db,
        device_id=device.id,
        actor_id=actor_id,
        from_status=current_status,
        to_status=to_status,
        notes=notes,
        photo_hash=photo_hash,
    )
    db.commit()
    db.refresh(device)
    return device

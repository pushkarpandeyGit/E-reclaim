# What this file does in E-Reclaim:
# Orchestrates volunteer pickup claims using Redis distributed locks (SET NX EX),
# live SLA countdown caching, and delayed Celery SLA checks (1800s default, 15s demo).

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.devices import get_device_or_404, serialize_device
from app.models import User
from app.redis_store import (
    acquire_device_lock,
    get_pickup_sla,
    push_activity,
    set_escalation_window,
    set_pickup_sla,
)
from app.schemas import ClaimPickupRequest
from app.state_machine import transition_device
from app.worker import check_pickup_sla


"""
Logic for claim_device_pickup():
1. Look up the volunteer by email and confirm they have 'volunteer' (or 'admin') role.
2. Acquire a 10-second Redis distributed lock ('lock:device:{id}') so concurrent claims fail in <1ms with 409.
3. Inside the lock, verify Device exists and run atomic transition_device(ASSESSED -> ASSIGNED) in Postgres.
4. Queue delayed Celery job check_pickup_sla.apply_async(..., countdown=payload.sla_seconds).
5. Save live SLA TTL key in Redis, push to activity:feed, and return device + task_id immediately.
"""
def claim_device_pickup(db: Session, device_id: int, payload: ClaimPickupRequest) -> dict:
    """Claim an ASSESSED gadget under a Redis lock and start the async Celery SLA timer."""
    volunteer = db.scalar(select(User).where(User.email == payload.volunteer_email.strip().lower()))
    if volunteer is None:
        raise HTTPException(status_code=404, detail=f"Volunteer '{payload.volunteer_email}' not found")
    if volunteer.role not in ("volunteer", "admin"):
        raise HTTPException(status_code=403, detail="Only active volunteers can claim pickups.")
    if not volunteer.is_active:
        raise HTTPException(status_code=403, detail="Volunteer account is currently inactive.")

    with acquire_device_lock(device_id, ttl_seconds=10):  # Prevents double-booking before hitting Postgres
        device = get_device_or_404(db, device_id)
        updated = transition_device(
            db=db,
            device=device,
            to_status="ASSIGNED",
            actor_id=volunteer.id,
            notes=payload.notes or f"Claimed by {volunteer.name} ({payload.sla_seconds}s SLA)",
            assigned_volunteer_id=volunteer.id,
        )

    task = check_pickup_sla.apply_async(
        args=[device_id, volunteer.email],
        countdown=payload.sla_seconds,  # 1800s default (30 min), or e.g. 15s in demo mode
    )
    set_pickup_sla(
        device_id=device_id,
        volunteer_name=volunteer.name,
        sla_seconds=payload.sla_seconds,
        task_id=task.id,
    )
    set_escalation_window(device_id=device_id, sla_seconds=payload.sla_seconds)  # Reused if escalation fires
    push_activity(
        "CLAIMED",
        device_id,
        f"Device #{device_id} claimed by {volunteer.name} ({payload.sla_seconds}s pickup window).",
    )
    return {
        "device": serialize_device(db, updated),
        "sla_seconds": payload.sla_seconds,
        "sla_task_id": task.id,
    }


"""
Logic for get_live_device_status():
1. First check Redis RAM ('pickup:sla:{device_id}') to avoid hitting Postgres during live polling.
2. If found in Redis, return status, volunteer_name, sla_task_id, and live sla_seconds_remaining.
3. If not in Redis (not assigned yet, expired, or already picked up), fall back cleanly to Postgres.
"""
def get_live_device_status(db: Session, device_id: int) -> dict:
    """Return real-time pickup status & SLA countdown (reads Redis first, falls back to Postgres)."""
    cached = get_pickup_sla(device_id)
    if cached:
        return {
            "device_id": device_id,
            "status": cached["status"],
            "volunteer_name": cached.get("volunteer_name"),
            "sla_seconds_remaining": cached.get("sla_seconds_remaining"),
            "sla_task_id": cached.get("sla_task_id"),
            "source": "redis_cache",
        }

    device = get_device_or_404(db, device_id)
    volunteer = db.get(User, device.assigned_volunteer_id) if device.assigned_volunteer_id else None
    return {
        "device_id": device.id,
        "status": device.status,
        "volunteer_name": volunteer.name if volunteer else None,
        "sla_seconds_remaining": 0 if device.status == "ASSIGNED" else None,
        "sla_task_id": None,
        "source": "postgres_fallback",
    }

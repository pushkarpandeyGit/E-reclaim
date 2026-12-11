# What this file does in E-Reclaim:
# Implements the Day 8 Timed Escalation Agent — rescues missed pickups by rolling
# ASSIGNED -> ASSESSED, skipping no-show volunteers via PostGIS, assigning the next
# closest active volunteer with a fresh SLA, and stopping safely after max retries.

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.devices import get_device_or_404, serialize_device
from app.models import User
from app.redis_store import (
    acquire_device_lock,
    clear_pickup_sla,
    get_escalation_state,
    push_activity,
    record_escalation_attempt,
    set_pickup_sla,
)
from app.routing import find_nearest_volunteer
from app.state_machine import transition_device


def _schedule_sla_check(device_id: int, volunteer_email: str, sla_seconds: int) -> str:
    """Queue the next delayed Celery SLA alarm without causing circular imports at module load."""
    from app.worker import check_pickup_sla

    task = check_pickup_sla.apply_async(
        args=[device_id, volunteer_email],
        countdown=sla_seconds,
    )
    return task.id


"""
Logic for escalate_device_pickup():
1. Acquire the Redis distributed lock ('lock:device:{id}') so no claim or handover races mid-swap.
2. Confirm Device is still 'ASSIGNED' (and matches timed_out_volunteer_email if called from Celery).
3. Move Device ASSIGNED -> ASSESSED (unassigning the no-show volunteer cleanly in custody_events).
4. Check max_escalations limit and ask PostGIS for the closest active volunteer NOT in skipped_ids.
5. If found, move ASSESSED -> ASSIGNED to the backup volunteer and start a fresh Celery SLA timer;
   if exhausted, leave at ASSESSED, clear SLA cache, and push 'ESCALATION_EXHAUSTED' alert.
"""
def escalate_device_pickup(
    db: Session,
    device_id: int,
    timed_out_volunteer_email: str | None = None,
    actor_email: str | None = None,
    sla_seconds: int | None = None,
    max_escalations: int = 2,
    notes: str | None = None,
    raise_on_non_assigned: bool = False,
) -> dict:
    """Handle a missed pickup SLA by escalating to the next nearest active volunteer."""
    actor = None
    if actor_email:
        actor = db.scalar(select(User).where(User.email == actor_email.strip().lower()))
        if actor is None:
            raise HTTPException(status_code=404, detail=f"Actor '{actor_email}' not found")
        if actor.role not in ("volunteer", "admin"):
            raise HTTPException(status_code=403, detail="Only a volunteer or admin can trigger escalation.")

    with acquire_device_lock(device_id, ttl_seconds=10):
        device = get_device_or_404(db, device_id)
        if device.status != "ASSIGNED":
            if raise_on_non_assigned:
                raise HTTPException(
                    status_code=409,
                    detail=f"Device #{device_id} is '{device.status}', expected 'ASSIGNED' to escalate.",
                )
            esc_state = get_escalation_state(device_id)
            return {
                "device_id": device_id,
                "outcome": f"skipped_status_{device.status}",
                "previous_volunteer": None,
                "reassigned_volunteer": None,
                "reassigned_volunteer_email": None,
                "escalation_count": int(esc_state.get("escalation_count", 0)),
                "skipped_volunteer_ids": list(esc_state.get("skipped_volunteer_ids", [])),
                "needs_admin": bool(esc_state.get("needs_admin", False)),
                "sla_seconds": int(esc_state.get("sla_seconds", 1800)),
                "new_sla_task_id": None,
                "device": serialize_device(db, device),
            }

        current_vol = db.get(User, device.assigned_volunteer_id) if device.assigned_volunteer_id else None
        if (
            timed_out_volunteer_email
            and current_vol
            and current_vol.email.lower() != timed_out_volunteer_email.strip().lower()
        ):
            # Another volunteer already holds this device — ignore stale earlier SLA task
            esc_state = get_escalation_state(device_id)
            return {
                "device_id": device_id,
                "outcome": "skipped_already_reassigned",
                "previous_volunteer": current_vol.name,
                "reassigned_volunteer": current_vol.name,
                "reassigned_volunteer_email": current_vol.email,
                "escalation_count": int(esc_state.get("escalation_count", 0)),
                "skipped_volunteer_ids": list(esc_state.get("skipped_volunteer_ids", [])),
                "needs_admin": bool(esc_state.get("needs_admin", False)),
                "sla_seconds": int(esc_state.get("sla_seconds", 1800)),
                "new_sla_task_id": None,
                "device": serialize_device(db, device),
            }

        esc_state = get_escalation_state(device_id)
        effective_sla = sla_seconds or int(esc_state.get("sla_seconds") or 1800)
        prev_vol_id = current_vol.id if current_vol else None
        prev_vol_name = current_vol.name if current_vol else "Unknown Volunteer"

        skipped_ids = list(esc_state.get("skipped_volunteer_ids", []))
        if prev_vol_id is not None and prev_vol_id not in skipped_ids:
            skipped_ids.append(prev_vol_id)

        audit_actor_id = actor.id if actor else (prev_vol_id or device.student_id)
        assessed_device = transition_device(
            db=db,
            device=device,
            to_status="ASSESSED",
            actor_id=audit_actor_id,
            notes=notes or f"SLA timeout for {prev_vol_name} — releasing pickup for escalation",
        )

        current_count = int(esc_state.get("escalation_count", 0))
        limit_reached = current_count >= max_escalations
        next_vol = (
            None
            if limit_reached
            else find_nearest_volunteer(db, assessed_device.hostel_id, exclude_user_ids=skipped_ids)
        )

        if next_vol is None:
            clear_pickup_sla(device_id)
            updated_state = record_escalation_attempt(
                device_id=device_id,
                skipped_volunteer_id=prev_vol_id,
                sla_seconds=effective_sla,
                increment_count=False,
                needs_admin=True,
            )
            reason = "max escalation limit reached" if limit_reached else "no backup volunteers available"
            push_activity(
                "ESCALATION_EXHAUSTED",
                device_id,
                f"ALERT: Device #{device_id} returned to ASSESSED ({reason}) — needs admin help!",
            )
            return {
                "device_id": device_id,
                "outcome": "escalation_exhausted",
                "previous_volunteer": prev_vol_name,
                "reassigned_volunteer": None,
                "reassigned_volunteer_email": None,
                "escalation_count": updated_state["escalation_count"],
                "skipped_volunteer_ids": updated_state["skipped_volunteer_ids"],
                "needs_admin": True,
                "sla_seconds": effective_sla,
                "new_sla_task_id": None,
                "device": serialize_device(db, assessed_device),
            }

        reassigned_device = transition_device(
            db=db,
            device=assessed_device,
            to_status="ASSIGNED",
            actor_id=next_vol["id"],
            notes=f"Auto-escalated from {prev_vol_name} to {next_vol['name']} ({effective_sla}s SLA)",
            assigned_volunteer_id=next_vol["id"],
        )
        updated_state = record_escalation_attempt(
            device_id=device_id,
            skipped_volunteer_id=prev_vol_id,
            sla_seconds=effective_sla,
            increment_count=True,
            needs_admin=False,
        )
        new_task_id = _schedule_sla_check(device_id, next_vol["email"], effective_sla)
        set_pickup_sla(
            device_id=device_id,
            volunteer_name=next_vol["name"],
            sla_seconds=effective_sla,
            task_id=new_task_id,
        )
        push_activity(
            "ESCALATED",
            device_id,
            f"Device #{device_id} escalated: {prev_vol_name} missed SLA -> reassigned to {next_vol['name']} ({next_vol['distance_m']}m away).",
        )
        return {
            "device_id": device_id,
            "outcome": "reassigned",
            "previous_volunteer": prev_vol_name,
            "reassigned_volunteer": next_vol["name"],
            "reassigned_volunteer_email": next_vol["email"],
            "escalation_count": updated_state["escalation_count"],
            "skipped_volunteer_ids": updated_state["skipped_volunteer_ids"],
            "needs_admin": False,
            "sla_seconds": effective_sla,
            "new_sla_task_id": new_task_id,
            "device": serialize_device(db, reassigned_device),
        }


"""
Logic for get_device_escalation_summary():
1. Verify the Device exists in Postgres (or 404) and look up any currently assigned volunteer.
2. Read the Redis escalation skip-list, retry count, SLA window, and needs_admin flag.
3. Combine DB status + Redis escalation tracking into one clean dashboard summary.
"""
def get_device_escalation_summary(db: Session, device_id: int) -> dict:
    """Return current escalation count, skipped volunteer IDs, and admin alert status."""
    device = get_device_or_404(db, device_id)
    volunteer = db.get(User, device.assigned_volunteer_id) if device.assigned_volunteer_id else None
    esc_state = get_escalation_state(device_id)
    return {
        "device_id": device.id,
        "status": device.status,
        "assigned_volunteer_name": volunteer.name if volunteer else None,
        "escalation_count": int(esc_state.get("escalation_count", 0)),
        "skipped_volunteer_ids": list(esc_state.get("skipped_volunteer_ids", [])),
        "sla_seconds": int(esc_state.get("sla_seconds", 1800)),
        "needs_admin": bool(esc_state.get("needs_admin", False)),
    }

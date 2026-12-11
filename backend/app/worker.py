# What this file does in E-Reclaim:
# Background worker setup (Celery) — pulls scheduled jobs from Redis (like SLA countdown
# checks and ping tests) and executes them asynchronously without blocking the API.

import os
from celery import Celery
from celery.result import AsyncResult

from app.db import SessionLocal
from app.escalation import escalate_device_pickup  # Day 8 auto-reassignment agent
from app.models import Device, User
from app.redis_store import push_activity

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

celery_app = Celery(
    "reclaim_worker",
    broker=REDIS_URL,   # Redis stores queued/delayed jobs waiting for worker
    backend=REDIS_URL,  # Redis stores task status & return values
)


@celery_app.task(name="reclaim.ping")
def ping_task():
    """Simple task proving Celery worker can receive and complete jobs."""
    return "pong from E-Reclaim worker"


"""
Logic for check_pickup_sla():
1. Triggered asynchronously by Celery after 'sla_seconds' (1800s default, 15s in demo mode).
2. Open a fresh Postgres session and load Device #device_id.
3. If status already moved to PICKED_UP/AT_RECYCLER/CERTIFIED, log 'SLA_MET' to Redis feed and exit cleanly.
4. If status is still ASSIGNED to that same volunteer, log 'SLA_EXPIRED' and run the Escalation Agent
   (releases ASSIGNED -> ASSESSED and reassigns the next nearest active volunteer with a fresh SLA).
5. Always close the DB session inside 'with SessionLocal()' so connections never leak.
"""
@celery_app.task(name="reclaim.check_pickup_sla")
def check_pickup_sla(device_id: int, volunteer_email: str) -> dict:
    """Verify pickup completion on deadline; auto-escalate to next volunteer if missed."""
    with SessionLocal() as db:
        device = db.get(Device, device_id)
        if device is None:
            return {"device_id": device_id, "outcome": "not_found"}

        if device.status in ("PICKED_UP", "AT_RECYCLER", "CERTIFIED"):
            push_activity(
                "SLA_MET",
                device_id,
                f"Device #{device_id} SLA met on time ({device.status}).",
            )
            return {"device_id": device_id, "sla_met": True, "status": device.status}

        if device.status == "ASSIGNED":
            assigned = db.get(User, device.assigned_volunteer_id) if device.assigned_volunteer_id else None
            if assigned and assigned.email.lower() == volunteer_email.strip().lower():
                push_activity(
                    "SLA_EXPIRED",
                    device_id,
                    f"ALERT: Device #{device_id} SLA expired — {assigned.name} missed pickup window!",
                )
                esc_result = escalate_device_pickup(
                    db=db,
                    device_id=device_id,
                    timed_out_volunteer_email=volunteer_email,
                )
                return {
                    "device_id": device_id,
                    "sla_met": False,
                    "expired": True,
                    "volunteer_email": volunteer_email,
                    "escalation_outcome": esc_result["outcome"],
                    "reassigned_to": esc_result.get("reassigned_volunteer"),
                    "new_sla_task_id": esc_result.get("new_sla_task_id"),
                    "escalation_count": esc_result.get("escalation_count"),
                    "needs_admin": esc_result.get("needs_admin"),
                }

        return {"device_id": device_id, "outcome": f"skipped_status_{device.status}"}


"""
Logic for get_job_status():
1. Ask Celery's Redis result backend for the AsyncResult matching task_id.
2. Read the current state ('PENDING', 'STARTED', 'SUCCESS', 'FAILURE').
3. Safely extract result dict if ready (or None if still waiting for countdown).
4. Return a clean JSON-serializable status summary for GET /jobs/{task_id}.
"""
def get_job_status(task_id: str) -> dict:
    """Inspect current state and output of any Celery background task."""
    res = AsyncResult(task_id, app=celery_app)
    return {
        "task_id": task_id,
        "state": res.state,
        "ready": res.ready(),
        "result": res.result if res.ready() and not res.failed() else None,
        "error": str(res.result) if res.failed() else None,
    }

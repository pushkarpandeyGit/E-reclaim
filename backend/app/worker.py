# What this file does in E-Reclaim:
# Background worker setup (Celery) — pulls scheduled jobs from Redis (like SLA countdown
# checks and ping tests) and executes them asynchronously without blocking the API.

import base64
import os
import ssl
from celery import Celery
from celery.result import AsyncResult
from fastapi import HTTPException

from app.db import SessionLocal
from app.escalation import escalate_device_pickup  # Day 8 auto-reassignment agent
from app.models import Device, User
from app.redis_store import push_activity

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

_celery_kwargs = {}
if REDIS_URL.startswith("rediss://"):
    _ssl_opts = {"ssl_cert_reqs": ssl.CERT_NONE}
    _celery_kwargs["broker_use_ssl"] = _ssl_opts
    _celery_kwargs["redis_backend_use_ssl"] = _ssl_opts

celery_app = Celery(
    "reclaim_worker",
    broker=REDIS_URL,   # Redis stores queued/delayed jobs waiting for worker
    backend=REDIS_URL,  # Redis stores task status & return values
    **_celery_kwargs,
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


"""
Logic for inspect_device_photo_task():
1. Decode base64 image bytes passed through Celery's Redis broker.
2. Open a fresh Postgres session and invoke inspect_and_submit_device() (pHash + 2-Pass Gemini).
3. Catch HTTPException cleanly (e.g. duplicate photo 409) so job status shows clean JSON instead of a crash.
4. Close the DB session automatically on exit.
"""
@celery_app.task(name="reclaim.inspect_device_photo")
def inspect_device_photo_task(
    student_email: str,
    block_code: str,
    image_b64: str,
    filename: str | None = None,
    notes: str | None = None,
) -> dict:
    """Run Day 9 pHash + 2-Pass Gemini Vision inspection asynchronously in reclaim-worker."""
    from app.vision_agent import inspect_and_submit_device

    image_bytes = base64.b64decode(image_b64.encode("ascii"))
    with SessionLocal() as db:
        try:
            result = inspect_and_submit_device(
                db=db,
                student_email=student_email,
                block_code=block_code,
                image_bytes=image_bytes,
                filename=filename,
                notes=notes,
            )
            # Strip nested datetime objects from Celery JSON payload or convert device ID/status cleanly
            device_info = result.get("device") or {}
            return {
                "accepted": result["accepted"],
                "device_id": device_info.get("id"),
                "device_status": device_info.get("status"),
                "image_phash": result["image_phash"],
                "final_category": result["final_category"],
                "final_condition": result["final_condition"],
                "override_applied": result["override_applied"],
                "reason": result["reason"],
                "confidence": result["confidence"],
            }
        except HTTPException as exc:
            return {
                "accepted": False,
                "status_code": exc.status_code,
                "error": exc.detail,
            }

# What this file does in E-Reclaim:
# Manages all fast in-memory Redis operations: distributed pickup locks (SET NX EX),
# live pickup SLA countdown keys (TTL), and the recent activity feed list.

from contextlib import contextmanager  # Lets us wrap lock acquire/release cleanly in a 'with' block
from datetime import datetime, timezone
import json
import os
import uuid  # Generates a unique lock owner token so we never delete another worker's lock
from fastapi import HTTPException
import redis

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
redis_client = redis.from_url(REDIS_URL, decode_responses=True)

# Lua script guarantees atomic "delete lock ONLY if I still own the token"
_UNLOCK_LUA = """
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
"""


"""
Logic for acquire_device_lock():
1. Create a unique lock key ('lock:device:{id}') and a random UUID owner token.
2. Ask Redis SET(key, token, nx=True, ex=ttl_seconds) so only ONE volunteer wins in <1ms.
3. If Redis returns False (another claim is already in progress), raise HTTP 409 Conflict immediately.
4. Yield control to the caller inside try/finally so the lock is always released safely.
5. In finally, run the Lua script to delete the key ONLY if our token still matches (safe against TTL expiry).
"""
@contextmanager
def acquire_device_lock(device_id: int, ttl_seconds: int = 10):
    """Acquire a short-lived distributed Redis lock for claiming a device pickup."""
    key = f"lock:device:{device_id}"
    token = str(uuid.uuid4())
    acquired = redis_client.set(key, token, nx=True, ex=ttl_seconds)  # NX = only if absent; EX = auto-expire
    if not acquired:
        raise HTTPException(
            status_code=409,
            detail=f"Device #{device_id} is currently being claimed by another volunteer.",
        )
    try:
        yield token
    finally:
        redis_client.eval(_UNLOCK_LUA, 1, key, token)


"""
Logic for set_pickup_sla():
1. Build a small JSON snapshot with device_id, volunteer_name, status ('ASSIGNED'), and task_id.
2. Save it in Redis under 'pickup:sla:{device_id}' with expiry ex=sla_seconds (default 1800s).
3. Redis automatically counts down the TTL every second until expiry or handover clear.
"""
def set_pickup_sla(
    device_id: int,
    volunteer_name: str,
    sla_seconds: int,
    task_id: str | None = None,
) -> None:
    """Store active pickup countdown state in Redis RAM with an automatic TTL."""
    payload = {
        "device_id": device_id,
        "status": "ASSIGNED",
        "volunteer_name": volunteer_name,
        "sla_seconds": sla_seconds,
        "sla_task_id": task_id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    redis_client.set(f"pickup:sla:{device_id}", json.dumps(payload), ex=sla_seconds)


"""
Logic for get_pickup_sla():
1. Read 'pickup:sla:{device_id}' and its remaining TTL (redis.ttl) from Redis RAM.
2. If the key does not exist (expired or cleared), return None cleanly.
3. Parse the JSON payload, attach sla_seconds_remaining (clamped >= 0), and return it.
"""
def get_pickup_sla(device_id: int) -> dict | None:
    """Read live SLA countdown snapshot and remaining seconds directly from Redis."""
    key = f"pickup:sla:{device_id}"
    raw = redis_client.get(key)
    if not raw:
        return None
    data = json.loads(raw)
    ttl = redis_client.ttl(key)
    data["sla_seconds_remaining"] = max(ttl, 0) if ttl is not None and ttl >= 0 else 0
    return data


"""
Logic for clear_pickup_sla():
1. Delete 'pickup:sla:{device_id}' from Redis once the volunteer scans QR/OTP or gets unassigned.
2. Prevents stale countdowns from showing after physical pickup is already complete.
"""
def clear_pickup_sla(device_id: int) -> None:
    """Remove active pickup SLA countdown from Redis after handover or reassignment."""
    redis_client.delete(f"pickup:sla:{device_id}")


"""
Logic for push_activity():
1. Package event_type, device_id, message, and current UTC timestamp into a JSON entry.
2. Push to the front of Redis list 'activity:feed' with LPUSH so newest events sit at index 0.
3. Trim the list with LTRIM(0, 49) so Redis memory stays bounded to the latest 50 events.
"""
def push_activity(event_type: str, device_id: int, message: str) -> None:
    """Append a real-time event to the bounded Redis activity feed (latest 50 items)."""
    entry = {
        "event_type": event_type,
        "device_id": device_id,
        "message": message,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    redis_client.lpush("activity:feed", json.dumps(entry))
    redis_client.ltrim("activity:feed", 0, 49)


"""
Logic for get_recent_activity():
1. Read up to 'limit' newest JSON entries from Redis list 'activity:feed' via LRANGE.
2. Parse each JSON string back into a Python dictionary.
3. Return the chronological list (newest first) for the live admin/student dashboard.
"""
def get_recent_activity(limit: int = 20) -> list[dict]:
    """Fetch recent live pickup & SLA events from Redis RAM."""
    raw_items = redis_client.lrange("activity:feed", 0, max(limit - 1, 0))
    return [json.loads(item) for item in raw_items]


"""
Logic for get_escalation_state():
1. Look up 'escalation:state:{device_id}' in Redis RAM.
2. If present, parse and return its skipped_volunteer_ids, escalation_count, sla_seconds, and needs_admin flags.
3. Otherwise return clean default values (no skipped volunteers, 0 escalations, 1800s default SLA).
"""
def get_escalation_state(device_id: int) -> dict:
    """Read current escalation skip-list and retry counter for a device from Redis."""
    raw = redis_client.get(f"escalation:state:{device_id}")
    if raw:
        return json.loads(raw)
    return {
        "device_id": device_id,
        "skipped_volunteer_ids": [],
        "escalation_count": 0,
        "sla_seconds": 1800,
        "needs_admin": False,
    }


"""
Logic for set_escalation_window():
1. Read the current escalation snapshot (preserving any existing skip-list & count).
2. Save the caller's sla_seconds (e.g. 15s demo or 1800s default) so auto-reassignment reuses the same window.
3. Persist in Redis with a 24h TTL so stale escalation metadata cleans itself up automatically.
"""
def set_escalation_window(device_id: int, sla_seconds: int) -> None:
    """Remember the active SLA window in Redis; reset prior exhausted cycle on a fresh claim."""
    state = get_escalation_state(device_id)
    if state.get("needs_admin"):
        state["skipped_volunteer_ids"] = []
        state["escalation_count"] = 0
    state["sla_seconds"] = sla_seconds
    state["needs_admin"] = False
    redis_client.set(f"escalation:state:{device_id}", json.dumps(state), ex=86400)


"""
Logic for record_escalation_attempt():
1. Load existing escalation state for device_id from Redis.
2. Append skipped_volunteer_id uniquely to skipped_volunteer_ids so we never re-pick a no-show volunteer.
3. Increment escalation_count when handing off to a new volunteer, or mark needs_admin if retries are exhausted.
4. Save back to Redis (24h TTL) and return the updated dictionary.
"""
def record_escalation_attempt(
    device_id: int,
    skipped_volunteer_id: int | None,
    sla_seconds: int,
    increment_count: bool = True,
    needs_admin: bool = False,
) -> dict:
    """Update the skip-list and escalation counter in Redis after a volunteer misses SLA."""
    state = get_escalation_state(device_id)
    skipped = list(state.get("skipped_volunteer_ids", []))
    if skipped_volunteer_id is not None and skipped_volunteer_id not in skipped:
        skipped.append(skipped_volunteer_id)

    count = int(state.get("escalation_count", 0))
    if increment_count:
        count += 1

    updated = {
        "device_id": device_id,
        "skipped_volunteer_ids": skipped,
        "escalation_count": count,
        "sla_seconds": sla_seconds,
        "needs_admin": needs_admin,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    redis_client.set(f"escalation:state:{device_id}", json.dumps(updated), ex=86400)
    return updated


"""
Logic for clear_escalation_state():
1. Delete 'escalation:state:{device_id}' once the gadget is successfully picked up via QR/OTP.
2. Keeps Redis tidy and resets skip history if needed later.
"""
def clear_escalation_state(device_id: int) -> None:
    """Remove escalation tracking metadata once pickup handover succeeds."""
    redis_client.delete(f"escalation:state:{device_id}")

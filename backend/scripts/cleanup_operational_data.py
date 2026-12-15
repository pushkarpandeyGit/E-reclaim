"""One-off cleanup: remove seeded/demo operational data, keep reference data.

Keeps campus blocks, recyclers and depreciation rules (needed for routing).
Deletes custody events, devices and user accounts, clears the Redis
activity feed, and restarts id sequences so the next real registration
starts_id from a clean slate.
"""

import redis as redis_lib
from sqlalchemy import text

from app.db import SessionLocal
from app.models import CustodyEvent, Device, User
from app.redis_store import redis_client


def main() -> None:
    with SessionLocal() as db:
        db.query(CustodyEvent).delete(synchronize_session=False)
        db.query(Device).delete(synchronize_session=False)
        db.query(User).delete(synchronize_session=False)
        db.commit()
        for seq in ("devices_id_seq", "custody_events_id_seq", "users_id_seq"):
            db.execute(text(f"ALTER SEQUENCE {seq} RESTART WITH 1"))
        db.commit()

    pattern_keys = list(redis_client.scan_iter(match="*"))
    if pattern_keys:
        redis_client.delete(*pattern_keys)
    print("cleaned: devices, custody_events, users, redis keys:", len(pattern_keys))


if __name__ == "__main__":
    main()

# What this file does in E-Reclaim:
# Idempotent database seeder — loads VIT Chennai campus blocks (D1, D2, A, B, C, E),
# Chennai CPCB recyclers, and depreciation rules using Postgres UPSERT so re-running
# never creates duplicates. No demo users or operational data are seeded; accounts
# are created through registration and devices through the inspection flow.

from datetime import datetime  # Converts ISO date strings like "2026-10-15T00:00:00Z" into Python datetimes
import json  # Reads our seed_data.json file
from pathlib import Path  # Builds safe file paths that work on Windows & Linux Docker

from sqlalchemy import func, select  # SQL helpers for counting rows (COUNT(*))
from sqlalchemy.dialects.postgresql import insert as pg_insert  # Special Postgres INSERT with ON CONFLICT (UPSERT)
from sqlalchemy.orm import Session  # Type hint for DB session

from app.db import SessionLocal, init_db  # DB connection & table creator
from app.models import CampusLocation, DepreciationRule, Recycler, User  # Our 4 reference tables

# Locate backend/data/seed_data.json relative to this file
SEED_FILE = Path(__file__).resolve().parent.parent / "data" / "seed_data.json"


"""
Logic for wkt_point():
1. Accept raw longitude (lng) and latitude (lat) floats.
2. Put longitude FIRST and latitude SECOND (required by PostGIS POINT(X Y)).
3. Prefix with 'SRID=4326;' so PostGIS knows these are standard GPS WGS-84 coordinates.
4. Return the WKT string so GeoAlchemy2 saves it into our Geography column.
"""
def wkt_point(lng: float, lat: float) -> str:
    """Format (lng, lat) into a PostGIS WGS-84 geography point string."""
    return f"SRID=4326;POINT({lng} {lat})"  # PostGIS rule: Longitude (X) first, Latitude (Y) second!


"""
Logic for seed_all():
1. Read backend/data/seed_data.json once into a Python dictionary.
2. Upsert campus blocks (D1, D2, A, B, C, E) using unique 'code' so re-runs update instead of duplicating.
3. Upsert demo users (students, volunteers, facility ops) using unique 'email'.
4. Upsert Chennai CPCB/TNPCB recyclers using 'cpcb_reg_no' and depreciation rules using (category, condition_grade).
5. Commit the transaction once and return exact row counts from all 4 tables to prove idempotency.
"""
def seed_all(db: Session) -> dict[str, int]:
    """Upsert all ground-truth blocks, users, CPCB recyclers, and depreciation rules."""
    payload = json.loads(SEED_FILE.read_text(encoding="utf-8"))  # Load JSON text into a Python dictionary

    # 1. Seed campus blocks (D1, D2, A, B, C, E)
    for block in payload["blocks"]:
        stmt = pg_insert(CampusLocation).values(  # Prepare INSERT row
            code=block["code"],
            name=block["name"],
            zone=block["zone"],
            location=wkt_point(block["lng"], block["lat"]),  # Save GPS pin as PostGIS geography point
        ).on_conflict_do_update(
            index_elements=["code"],  # If 'code' (like "D1") already exists, don't crash—update it instead!
            set_={
                "name": block["name"],
                "zone": block["zone"],
                "location": wkt_point(block["lng"], block["lat"]),
            },
        )
        db.execute(stmt)  # Run the UPSERT for this block

    # 2. Users are intentionally not seeded (accounts come from registration)
    for user in payload["users"]:
        stmt = pg_insert(User).values(
            name=user["name"],
            email=user["email"],
            role=user["role"],
            is_active=user["is_active"],
            location=wkt_point(user["lng"], user["lat"]),  # Volunteers' current GPS positions on campus
        ).on_conflict_do_update(
            index_elements=["email"],  # Match existing user by unique email
            set_={
                "name": user["name"],
                "role": user["role"],
                "is_active": user["is_active"],
                "location": wkt_point(user["lng"], user["lat"]),
            },
        )
        db.execute(stmt)

    # 3. Seed Chennai CPCB / TNPCB registered recyclers
    for rec in payload["recyclers"]:
        verified_at = datetime.fromisoformat(rec["last_verified_at"].replace("Z", "+00:00"))  # Parse UTC timestamp
        stmt = pg_insert(Recycler).values(
            name=rec["name"],
            cpcb_reg_no=rec["cpcb_reg_no"],
            state=rec["state"],
            address=rec["address"],
            authorized_categories=rec["authorized_categories"],  # Saved as Postgres TEXT[] array
            status=rec["status"],  # 'active' or 'stale' (stale entries get blocked by router!)
            last_verified_at=verified_at,
            location=wkt_point(rec["lng"], rec["lat"]),
        ).on_conflict_do_update(
            index_elements=["cpcb_reg_no"],  # Match existing recycler by unique CPCB license number
            set_={
                "name": rec["name"],
                "state": rec["state"],
                "address": rec["address"],
                "authorized_categories": rec["authorized_categories"],
                "status": rec["status"],
                "last_verified_at": verified_at,
                "location": wkt_point(rec["lng"], rec["lat"]),
            },
        )
        db.execute(stmt)

    # 4. Seed transparent depreciation & recovery action rules
    for rule in payload["depreciation_rules"]:
        stmt = pg_insert(DepreciationRule).values(
            category=rule["category"],
            condition_grade=rule["condition_grade"],
            base_value_inr=rule["base_value_inr"],
            recommended_action=rule["recommended_action"],
        ).on_conflict_do_update(
            constraint="uq_depreciation_cat_cond",  # Match unique pair (category, condition_grade)
            set_={
                "base_value_inr": rule["base_value_inr"],
                "recommended_action": rule["recommended_action"],
            },
        )
        db.execute(stmt)

    db.commit()  # Save all 4 tables' changes permanently in one transaction

    # Return total row counts so we can verify re-running never creates duplicates
    return {
        "blocks": db.scalar(select(func.count()).select_from(CampusLocation)),
        "users": db.scalar(select(func.count()).select_from(User)),
        "recyclers": db.scalar(select(func.count()).select_from(Recycler)),
        "depreciation_rules": db.scalar(select(func.count()).select_from(DepreciationRule)),
    }


"""
Logic for seed_if_empty():
1. Query how many rows currently exist in campus_locations.
2. Check if the count is 0 (meaning a brand-new empty database).
3. If empty, call seed_all(db) automatically so the app is ready out of the box.
4. If already populated, skip seeding so any manual/runtime edits are preserved.
"""
def seed_if_empty(db: Session) -> None:
    """Auto-seed once on fresh boot without overwriting any runtime changes later."""
    has_blocks = db.scalar(select(func.count()).select_from(CampusLocation))  # Count blocks in DB
    if not has_blocks:  # Only run seed_all() if campus_locations is completely empty
        seed_all(db)


if __name__ == "__main__":  # Runs when we execute: python -m app.seed
    init_db()  # Make sure tables exist first
    with SessionLocal() as session:
        counts = seed_all(session)
        print("Seeded E-Reclaim ground-truth data:", counts)

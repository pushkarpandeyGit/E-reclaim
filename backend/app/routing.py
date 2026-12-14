# What this file does in E-Reclaim:
# Runs PostGIS spatial queries to list campus blocks, check CPCB recycler compliance,
# and match each pickup to the closest active volunteer (<-> KNN) and legal recycler (ST_DWithin).

import json  # Converts GeoJSON text returned by Postgres into Python dicts
from sqlalchemy import func, literal, select  # SQL query builder & PostGIS function caller (func.ST_*)
from sqlalchemy.orm import Session  # DB session type hint

from app.models import CampusLocation, Recycler, User  # Tables we query here


"""
Logic for _geojson_dict():
1. PostGIS ST_AsGeoJSON() returns a raw JSON string, not a Python dictionary.
2. Check if the returned string is None (missing location).
3. If present, parse the JSON text with json.loads() into a clean Python dict.
4. Otherwise return None safely without crashing.
"""
def _geojson_dict(geojson_str: str | None) -> dict | None:
    """Parse PostGIS ST_AsGeoJSON string into a Python dict with [lng, lat]."""
    return json.loads(geojson_str) if geojson_str else None


"""
Logic for _block_point_expr():
1. Query PostGIS ST_AsGeoJSON() for the given CampusLocation row so we get [lng, lat] floats.
2. Unpack longitude and latitude from the GeoJSON coordinates array.
3. Build a PostGIS ST_GeogFromText('SRID=4326;POINT(lng lat)') SQL expression.
4. Return both the GeoJSON dict (for the frontend) and the Geography expression (for ST_Distance/ST_DWithin/<-> without needing shapely).
"""
def _block_point_expr(db: Session, block: CampusLocation):
    """Return (geojson_dict, PostGIS Geography SQL expression) for a campus block."""
    geo_str = db.scalar(
        select(func.ST_AsGeoJSON(CampusLocation.location)).where(CampusLocation.id == block.id)
    )
    geo = _geojson_dict(geo_str)
    lng, lat = geo["coordinates"]
    return geo, func.ST_GeogFromText(f"SRID=4326;POINT({lng} {lat})")


"""
Logic for list_locations():
1. Query all rows from campus_locations ordered by ID.
2. Ask PostGIS ST_AsGeoJSON() to convert binary Geography points into readable JSON.
3. Parse each GeoJSON string into a Python dict and unpack [lng, lat] floats.
4. Build a clean list of block dicts (D1, D2, A, B, C, E) with code, name, zone, lng, lat, geojson.
5. Return that list for React dropdowns and campus map markers.
"""
def list_locations(db: Session) -> list[dict]:
    """Return all campus blocks (D1, D2, A, B, C, E) with GeoJSON pins for dropdowns & maps."""
    rows = db.execute(
        select(
            CampusLocation.id,
            CampusLocation.code,
            CampusLocation.name,
            CampusLocation.zone,
            func.ST_AsGeoJSON(CampusLocation.location).label("geojson"),  # Turn binary GPS into {"type":"Point","coordinates":[lng,lat]}
        ).order_by(CampusLocation.id)
    ).all()

    results = []
    for row in rows:
        geo = _geojson_dict(row.geojson)  # Convert string -> dict
        lng, lat = geo["coordinates"] if geo else (None, None)  # Unpack [lng, lat] for easy frontend use
        results.append(
            {
                "id": row.id,
                "code": row.code,
                "name": row.name,
                "zone": row.zone,
                "lng": lng,
                "lat": lat,
                "geojson": geo,
            }
        )
    return results


"""
Logic for list_volunteers():
1. Query all users whose role == 'volunteer' and who have a PostGIS location.
2. If block_code is provided, measure ST_Distance in meters from that campus block.
3. Unpack GeoJSON [lng, lat] coordinates and is_active status for the live campus map.
4. Return sorted list (closest first if block_code given, otherwise ordered by ID).
"""
def list_volunteers(db: Session, block: CampusLocation | None = None) -> list[dict]:
    """Return all campus volunteers with PostGIS coordinates and optional distance from a block."""
    block_geog = None
    if block is not None:
        _, block_geog = _block_point_expr(db, block)

    if block_geog is not None:
        rows = db.execute(
            select(
                User,
                func.round(func.ST_Distance(User.location, block_geog)).label("distance_m"),
                func.ST_AsGeoJSON(User.location).label("geojson"),
            )
            .where(User.role == "volunteer", User.location.is_not(None))
            .order_by(User.location.op("<->")(block_geog))
        ).all()
    else:
        rows = db.execute(
            select(
                User,
                literal(None).label("distance_m"),
                func.ST_AsGeoJSON(User.location).label("geojson"),
            )
            .where(User.role == "volunteer", User.location.is_not(None))
            .order_by(User.id)
        ).all()

    results = []
    for vol_user, dist_m, geo_str in rows:
        geo = _geojson_dict(geo_str)
        lng, lat = geo["coordinates"] if geo else (None, None)
        results.append(
            {
                "id": vol_user.id,
                "name": vol_user.name,
                "email": vol_user.email,
                "is_active": vol_user.is_active,
                "distance_m": int(dist_m) if dist_m is not None else None,
                "lng": lng,
                "lat": lat,
                "geojson": geo,
            }
        )
    return results


"""
Logic for get_block():
1. Take user-supplied block_code (which might be lowercase or have spaces like ' d1 ').
2. Clean it using .strip().upper() so it matches our DB codes ('D1', 'D2', 'A', 'B', 'C', 'E').
3. Query campus_locations where code equals the cleaned string.
4. Return the matching CampusLocation ORM object (or None if not found).
"""
def get_block(db: Session, block_code: str) -> CampusLocation | None:
    """Fetch one campus block by short code (cleans spaces & uppercase, e.g. ' d1 ' -> 'D1')."""
    return db.scalar(
        select(CampusLocation).where(CampusLocation.code == block_code.strip().upper())
    )


"""
Logic for evaluate_recyclers():
1. If a campus block is given, build its PostGIS Geography expression and compute ST_Distance in meters sorted via GiST KNN (<->).
2. Convert each recycler's PostGIS location via ST_AsGeoJSON and meters into kilometers.
3. Check 3 compliance rules per recycler: status == 'active', category in authorized_categories, distance <= max_km.
4. Record every failed check inside blocked_reasons and set compliant = True only if zero rules failed.
5. Return the full list so the frontend/admin can display both compliant recyclers and why others were blocked.
"""
def evaluate_recyclers(
    db: Session,
    block: CampusLocation | None = None,
    category: str | None = None,
    max_km: float = 25.0,
) -> list[dict]:
    """List all recyclers with optional distance from a block and explain why any are blocked."""
    block_geog = _block_point_expr(db, block)[1] if block is not None else None
    clean_category = category.strip().lower() if category else None  # Normalize spaces & casing

    # If a block was provided, ask PostGIS for exact distance in meters; otherwise return NULL
    dist_expr = (
        func.round(func.ST_Distance(Recycler.location, block_geog)).label("distance_m")
        if block_geog is not None
        else literal(None).label("distance_m")
    )

    stmt = select(
        Recycler,
        func.ST_AsGeoJSON(Recycler.location).label("geojson"),  # Map pin for frontend
        dist_expr,
    )
    if block_geog is not None:
        stmt = stmt.order_by(Recycler.location.op("<->")(block_geog))  # Sort nearest-first using GiST KNN index!
    else:
        stmt = stmt.order_by(Recycler.id)

    rows = db.execute(stmt).all()
    items = []
    for rec, geo_str, dist_m in rows:
        geo = _geojson_dict(geo_str)
        lng, lat = geo["coordinates"] if geo else (None, None)
        dist_km = round(float(dist_m) / 1000.0, 2) if dist_m is not None else None  # Meters -> Kilometers

        # Run our 3 CPCB compliance & distance rules on every facility
        blocked_reasons = []
        if rec.status != "active":  # Rule 1: Must not be 'stale' or 'suspended'
            blocked_reasons.append(f"CPCB status is '{rec.status}' (not active)")
        if clean_category and clean_category not in rec.authorized_categories:  # Rule 2: Must be licensed for this gadget type
            blocked_reasons.append(f"not CPCB-authorized for '{clean_category}'")
        if dist_km is not None and dist_km > max_km:  # Rule 3: Must be within max_km radius
            blocked_reasons.append(f"outside {max_km} km service radius ({dist_km} km)")

        items.append(
            {
                "id": rec.id,
                "name": rec.name,
                "cpcb_reg_no": rec.cpcb_reg_no,
                "state": rec.state,
                "address": rec.address,
                "status": rec.status,
                "authorized_categories": rec.authorized_categories,
                "last_verified_at": rec.last_verified_at.isoformat() if rec.last_verified_at else None,
                "distance_km": dist_km,
                "compliant": len(blocked_reasons) == 0,  # True only if zero compliance rules failed
                "blocked_reasons": blocked_reasons,
                "lng": lng,
                "lat": lat,
                "geojson": geo,
            }
        )
    return items


"""
Logic for _find_nearest_volunteer_by_geog():
1. Query active volunteers who have a saved PostGIS GPS location.
2. If exclude_user_ids is provided (e.g. volunteers who already missed SLA), exclude them with NOT IN.
3. Order remaining volunteers nearest-first using GiST KNN (<->) from block_geog and limit to 1.
4. Return a clean dict with volunteer id, name, email, distance_m, and geojson (or None if none available).
"""
def _find_nearest_volunteer_by_geog(
    db: Session,
    block_geog,
    exclude_user_ids: list[int] | None = None,
) -> dict | None:
    """Shared PostGIS nearest-volunteer query supporting an exclusion list for escalation."""
    filters = [
        User.role == "volunteer",
        User.is_active.is_(True),
        User.location.is_not(None),
    ]
    if exclude_user_ids:
        filters.append(User.id.notin_(exclude_user_ids))  # Skip volunteers who already missed this pickup

    vol_row = db.execute(
        select(
            User,
            func.round(func.ST_Distance(User.location, block_geog)).label("distance_m"),  # Exact meters
            func.ST_AsGeoJSON(User.location).label("geojson"),
        )
        .where(*filters)
        .order_by(User.location.op("<->")(block_geog))  # Fast index-ordered nearest neighbor
        .limit(1)
    ).first()

    if not vol_row:
        return None

    vol_user, vol_dist_m, vol_geo_str = vol_row
    return {
        "id": vol_user.id,
        "name": vol_user.name,
        "email": vol_user.email,
        "distance_m": int(vol_dist_m),
        "geojson": _geojson_dict(vol_geo_str),
    }


"""
Logic for find_nearest_volunteer():
1. Fetch the CampusLocation row matching block_id.
2. Build its PostGIS Geography expression via _block_point_expr().
3. Call _find_nearest_volunteer_by_geog() excluding any skipped volunteer IDs.
4. Return the next closest eligible volunteer dict (or None if everyone was skipped).
"""
def find_nearest_volunteer(
    db: Session,
    block_id: int,
    exclude_user_ids: list[int] | None = None,
) -> dict | None:
    """Find the closest active volunteer to a campus block while skipping listed volunteer IDs."""
    block = db.get(CampusLocation, block_id)
    if block is None:
        return None
    _, block_geog = _block_point_expr(db, block)
    return _find_nearest_volunteer_by_geog(db, block_geog, exclude_user_ids=exclude_user_ids)


"""
Logic for match_pickup_route():
1. Look up the requested campus block and build its GeoJSON + PostGIS Geography SQL expression.
2. Find the #1 closest active volunteer using GiST KNN (<->) and measure exact distance in meters.
3. Find the #1 closest legal CPCB recycler using active status + GIN array check + ST_DWithin(max_km * 1000m) + (<->) order.
4. Run evaluate_recyclers() to collect skipped/non-compliant facilities and their blocked reasons for transparency.
5. Return block pin, matched volunteer, matched compliant recycler, and skipped list as one JSON response.
"""
def match_pickup_route(
    db: Session,
    block_code: str,
    category: str,
    max_km: float = 25.0,
) -> dict | None:
    """Find nearest active volunteer (<->) and nearest compliant CPCB recycler (ST_DWithin)."""
    clean_category = category.strip().lower()  # Normalize accidental spaces like ' charger' -> 'charger'
    block = get_block(db, block_code)
    if block is None:  # Invalid block code -> endpoint returns HTTP 404
        return None

    # Fetch block's GeoJSON pin & clean PostGIS Geography SQL expression
    block_geo, block_geog = _block_point_expr(db, block)

    # Step A: Find closest active volunteer using GiST KNN (<->)
    volunteer = _find_nearest_volunteer_by_geog(db, block_geog)

    # Step B: Find closest COMPLIANT CPCB recycler within max_km
    rec_row = db.execute(
        select(
            Recycler,
            func.round(func.ST_Distance(Recycler.location, block_geog)).label("distance_m"),
            func.ST_AsGeoJSON(Recycler.location).label("geojson"),
        )
        .where(
            Recycler.status == "active",  # Block stale/suspended facilities
            Recycler.authorized_categories.contains([clean_category]),  # Postgres GIN array check ('battery' = ANY(...))
            func.ST_DWithin(Recycler.location, block_geog, max_km * 1000.0),  # GiST spatial radius filter (meters)
        )
        .order_by(Recycler.location.op("<->")(block_geog))  # Closest compliant facility first
        .limit(1)
    ).first()

    matched_recycler = None
    if rec_row:
        rec_obj, rec_dist_m, rec_geo_str = rec_row
        rec_geo = _geojson_dict(rec_geo_str)
        matched_recycler = {
            "id": rec_obj.id,
            "name": rec_obj.name,
            "cpcb_reg_no": rec_obj.cpcb_reg_no,
            "address": rec_obj.address,
            "authorized_categories": rec_obj.authorized_categories,
            "distance_km": round(float(rec_dist_m) / 1000.0, 2),
            "geojson": rec_geo,
        }

    # Step C: Also list which closer/stale facilities were skipped (so UI/demo can show why!)
    all_evaluated = evaluate_recyclers(db, block=block, category=clean_category, max_km=max_km)
    skipped = [
        {
            "name": r["name"],
            "cpcb_reg_no": r["cpcb_reg_no"],
            "distance_km": r["distance_km"],
            "reasons": r["blocked_reasons"],
        }
        for r in all_evaluated
        if not r["compliant"]
    ]

    return {
        "block": {
            "id": block.id,
            "code": block.code,
            "name": block.name,
            "zone": block.zone,
            "geojson": block_geo,
        },
        "category": clean_category,
        "matched_volunteer": volunteer,
        "matched_recycler": matched_recycler,
        "skipped_non_compliant_recyclers": skipped,
    }

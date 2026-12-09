# What this file does in E-Reclaim:
# Business logic for listing, fetching, and transitioning e-waste devices—connecting
# depreciation rules, PostGIS CPCB recycler matching, OTP generation, and the FSM.

import secrets  # Cryptographically strong random numbers for 6-digit pickup OTPs
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import CampusLocation, CustodyEvent, DepreciationRule, Device, Recycler, User
from app.routing import get_block, match_pickup_route
from app.schemas import DeviceCreate, DeviceTransitionRequest
from app.state_machine import record_custody_event, transition_device


"""
Logic for serialize_device():
1. Look up human-readable names for the device's campus block, assigned volunteer, and target recycler.
2. Fetch all CustodyEvent rows for this device sorted chronologically (oldest -> newest).
3. Convert numeric Decimal estimated_value_inr to float and format custody events cleanly.
4. Return a clean dictionary matching the DeviceOut Pydantic response schema.
"""
def serialize_device(db: Session, device: Device) -> dict:
    """Convert a Device ORM row into a clean response dictionary with names & custody timeline."""
    block = db.get(CampusLocation, device.hostel_id)
    volunteer = db.get(User, device.assigned_volunteer_id) if device.assigned_volunteer_id else None
    recycler = db.get(Recycler, device.target_recycler_id) if device.target_recycler_id else None
    events = db.scalars(
        select(CustodyEvent)
        .where(CustodyEvent.device_id == device.id)
        .order_by(CustodyEvent.id.asc())
    ).all()

    return {
        "id": device.id,
        "student_id": device.student_id,
        "block_code": block.code if block else "",
        "block_name": block.name if block else "",
        "assigned_volunteer_id": device.assigned_volunteer_id,
        "assigned_volunteer_name": volunteer.name if volunteer else None,
        "target_recycler_id": device.target_recycler_id,
        "target_recycler_name": recycler.name if recycler else None,
        "category": device.category,
        "condition_grade": device.condition_grade,
        "recommended_action": device.recommended_action,
        "estimated_value_inr": float(device.estimated_value_inr),
        "ai_details": device.ai_details or {},
        "status": device.status,
        "pickup_otp": device.pickup_otp,
        "created_at": device.created_at,
        "updated_at": device.updated_at,
        "custody_events": [
            {
                "id": ev.id,
                "from_status": ev.from_status,
                "to_status": ev.to_status,
                "notes": ev.notes,
                "prev_hash": ev.prev_hash,
                "event_hash": ev.event_hash,
                "created_at": ev.created_at,
            }
            for ev in events
        ],
    }


"""
Logic for create_device():
1. Look up the student by email and campus block by block_code (returning 404 if either is missing).
2. Query depreciation_rules for (category, condition_grade) to get transparent INR value & action.
3. Run Day 4's match_pickup_route() to assign the nearest CPCB-compliant recycler for this category.
4. Generate a random 6-digit pickup_otp, save the Device as 'LISTED', and write the GENESIS custody event.
5. Commit and return the serialized DeviceOut payload.
"""
def create_device(db: Session, payload: DeviceCreate) -> dict:
    """List a new gadget, compute documented depreciation value, match legal recycler, and log GENESIS."""
    student = db.scalar(select(User).where(User.email == payload.student_email.strip().lower()))
    if student is None:
        raise HTTPException(status_code=404, detail=f"Student '{payload.student_email}' not found")

    block = get_block(db, payload.block_code)
    if block is None:
        raise HTTPException(status_code=404, detail=f"Block '{payload.block_code}' not found")

    rule = db.scalar(
        select(DepreciationRule).where(
            DepreciationRule.category == payload.category,
            DepreciationRule.condition_grade == payload.condition_grade,
        )
    )
    est_value = rule.base_value_inr if rule else 0
    rec_action = rule.recommended_action if rule else "recycle"

    route_info = match_pickup_route(db, block_code=block.code, category=payload.category)
    matched_recycler = route_info.get("matched_recycler") if route_info else None
    target_recycler_id = matched_recycler["id"] if matched_recycler else None

    details = dict(payload.ai_details)
    if payload.notes:
        details["student_notes"] = payload.notes

    device = Device(
        student_id=student.id,
        hostel_id=block.id,
        target_recycler_id=target_recycler_id,
        category=payload.category,
        condition_grade=payload.condition_grade,
        recommended_action=rec_action,
        estimated_value_inr=est_value,
        ai_details=details,
        status="LISTED",
        pickup_otp=f"{secrets.randbelow(1_000_000):06d}",  # 6-digit OTP for QR/OTP handover
    )
    db.add(device)
    db.flush()  # Populate device.id before writing the GENESIS custody event

    record_custody_event(
        db=db,
        device_id=device.id,
        actor_id=student.id,
        from_status=None,
        to_status="LISTED",
        notes=payload.notes or f"Listed at {block.name}",
    )
    db.commit()
    db.refresh(device)
    return serialize_device(db, device)


"""
Logic for list_devices():
1. Start a SELECT query on Device ordered newest-first (id DESC).
2. If status filter is provided, clean it and filter by Device.status.
3. If block_code filter is provided, resolve the CampusLocation and filter by Device.hostel_id.
4. Serialize every matching Device row via serialize_device() and return the list.
"""
def list_devices(
    db: Session,
    status: str | None = None,
    block_code: str | None = None,
) -> list[dict]:
    """List gadgets optionally filtered by FSM status or campus block code."""
    stmt = select(Device).order_by(Device.id.desc())
    if status:
        stmt = stmt.where(Device.status == status.strip().upper())
    if block_code:
        block = get_block(db, block_code)
        if block is None:
            raise HTTPException(status_code=404, detail=f"Block '{block_code}' not found")
        stmt = stmt.where(Device.hostel_id == block.id)

    devices = db.scalars(stmt).all()
    return [serialize_device(db, d) for d in devices]


"""
Logic for get_device_or_404():
1. Fetch the Device row by primary key device_id.
2. If not found, raise HTTP 404 Not Found.
3. Return the Device ORM object.
"""
def get_device_or_404(db: Session, device_id: int) -> Device:
    """Fetch a single Device by ID or raise 404."""
    device = db.get(Device, device_id)
    if device is None:
        raise HTTPException(status_code=404, detail=f"Device #{device_id} not found")
    return device


"""
Logic for apply_device_transition():
1. Fetch the target Device (or 404) and the actor User by actor_email (or 404).
2. If transitioning to 'ASSIGNED' and no volunteer is assigned yet, suggest the nearest active volunteer via PostGIS.
3. Call transition_device() in state_machine.py to validate the transition and log the hash-chained custody event.
4. Return the updated serialized DeviceOut dictionary.
"""
def apply_device_transition(
    db: Session,
    device_id: int,
    payload: DeviceTransitionRequest,
) -> dict:
    """Validate actor & route, execute FSM transition, and return updated device timeline."""
    if payload.to_status == "PICKED_UP":
        raise HTTPException(
            status_code=400,
            detail="PICKED_UP requires student QR/OTP verification. Use POST /devices/{id}/pickup-verify.",
        )
    if payload.to_status == "CERTIFIED":
        raise HTTPException(
            status_code=400,
            detail="CERTIFIED requires recycler confirmation. Use POST /devices/{id}/certify.",
        )

    device = get_device_or_404(db, device_id)
    actor = db.scalar(select(User).where(User.email == payload.actor_email.strip().lower()))
    if actor is None:
        raise HTTPException(status_code=404, detail=f"Actor '{payload.actor_email}' not found")

    volunteer_id = None
    if payload.to_status == "ASSIGNED":
        if actor.role == "volunteer":
            volunteer_id = actor.id  # Volunteer claiming the pickup directly
        else:
            block = db.get(CampusLocation, device.hostel_id)
            route = match_pickup_route(db, block.code, device.category) if block else None
            if route and route.get("matched_volunteer"):
                volunteer_id = route["matched_volunteer"]["id"]  # Auto-pick nearest volunteer

    updated = transition_device(
        db=db,
        device=device,
        to_status=payload.to_status,
        actor_id=actor.id,
        notes=payload.notes,
        assigned_volunteer_id=volunteer_id,
    )
    return serialize_device(db, updated)

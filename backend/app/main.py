# What this file does in E-Reclaim:
# Main FastAPI backend server — initializes Postgres/PostGIS tables + demo data on boot,
# serves spatial routing & compliance endpoints, and queues Celery worker jobs.

from contextlib import asynccontextmanager  # Runs setup once when FastAPI boots
import base64
import os  # Reads environment variables injected by Docker Compose
from typing import Literal
from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Response, UploadFile  # Core API tools + uploads
from fastapi.middleware.cors import CORSMiddleware  # Lets React (:5173) call API (:8000)
import redis  # Python client for Redis container
from sqlalchemy import select, text  # Safe SQL builders
from sqlalchemy.orm import Session  # Per-request DB session type

from app.auth import (
    create_access_token,
    ensure_email_matches,
    find_user_by_email,
    get_current_user,
    hash_password,
    require_role,
    verify_password,
)
from app.claims import claim_device_pickup, get_live_device_status
from app.db import SessionLocal, get_db, init_db  # DB session & table setup
from app.models import User
from app.devices import (
    apply_device_transition,
    create_device,
    get_device_or_404,
    list_devices,
    serialize_device,
)
from app.escalation import escalate_device_pickup, get_device_escalation_summary
from app.handover import (
    certify_device,
    get_device_qr_info,
    verify_device_chain,
    verify_pickup_handover,
)
from app.redis_store import get_recent_activity
from app.routing import evaluate_recyclers, get_block, list_locations, list_volunteers, match_pickup_route  # PostGIS helpers
from app.schemas import (
    AsyncVisionJobOut,
    AuthLoginRequest,
    AuthOut,
    AuthRegisterRequest,
    AuthUserOut,
    CertifyRequest,
    ClaimPickupOut,
    ClaimPickupRequest,
    DeviceCreate,
    DeviceOut,
    DeviceTransitionRequest,
    EscalateRequest,
    EscalationOut,
    EscalationStateOut,
    JobStatusOut,
    LivePickupOut,
    PickupVerifyRequest,
    StudentOut,
    StudentSessionRequest,
    VerifyChainOut,
    VisionInspectionOut,
    VolunteerOut,
    VolunteerSessionRequest,
)  # Pydantic validation schemas
from app.seed import seed_if_empty  # Auto-loads seed data once if DB is empty
from app.vision_agent import inspect_and_submit_device
from app.worker import get_job_status, inspect_device_photo_task, ping_task  # Background Celery tasks & status reader

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
redis_client = redis.from_url(REDIS_URL, decode_responses=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Enable PostGIS, create tables, and seed reference blocks/recyclers if empty."""
    init_db()
    with SessionLocal() as db:
        seed_if_empty(db)
    yield


app = FastAPI(title="E-Reclaim API", version="0.6.0", lifespan=lifespan)

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    """Confirm API container is alive."""
    return {"app": "E-Reclaim", "status": "running", "day": 7}


@app.get("/health")
def health(db: Session = Depends(get_db)):
    """Verify live connectivity to Postgres (PostGIS) and Redis."""
    db_status = "error"
    postgis_version = None
    redis_status = "error"

    try:
        postgis_version = db.execute(text("SELECT PostGIS_Version();")).scalar()
        db_status = "ok"
    except Exception as exc:
        db_status = f"error: {exc}"

    try:
        if redis_client.ping():
            redis_status = "ok"
    except Exception as exc:
        redis_status = f"error: {exc}"

    overall = "ok" if db_status == "ok" and redis_status == "ok" else "degraded"
    return {
        "status": overall,
        "postgres": db_status,
        "postgis_version": postgis_version,
        "redis": redis_status,
    }


@app.get("/db/tables")
def list_tables(db: Session = Depends(get_db)):
    """List all public application tables currently created in PostgreSQL."""
    rows = db.execute(
        text(
            "SELECT tablename FROM pg_tables "
            "WHERE schemaname = 'public' AND tablename != 'spatial_ref_sys' "
            "ORDER BY tablename;"
        )
    ).scalars().all()
    return {"tables": list(rows)}


def _auth_out(user: User) -> dict:
    """Build the token + profile response shared by register and login."""
    return {
        "access_token": create_access_token(user),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "is_active": user.is_active,
        },
    }


def _set_user_location(db: Session, user_id: int, block_code: str) -> None:
    """Pin a user to a campus block using raw coordinates (avoids WKB round-trip)."""
    coords = db.execute(
        text(
            "SELECT ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat "
            "FROM campus_locations WHERE code = :code"
        ),
        {"code": block_code},
    ).first()
    if coords is None:
        return
    db.execute(
        text("UPDATE users SET location = ST_GeogFromText(:wkt) WHERE id = :uid"),
        {"wkt": f"SRID=4326;POINT({coords.lng} {coords.lat})", "uid": user_id},
    )


def _register_account(db: Session, payload: AuthRegisterRequest, role: str) -> dict:
    """Create a new account with a hashed password (409 if the email is taken)."""
    existing = find_user_by_email(db, payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please sign in instead.",
        )
    if role == "volunteer":
        block = get_block(db, payload.block_code)
        if block is None:
            raise HTTPException(status_code=404, detail=f"Block '{payload.block_code}' not found")
    created = User(
        name=payload.name,
        email=payload.email,
        role=role,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(created)
    db.flush()
    if role in ("student", "volunteer"):
        _set_user_location(db, created.id, payload.block_code)
    db.commit()
    db.refresh(created)
    return _auth_out(created)


def _login_account(db: Session, payload: AuthLoginRequest, role: str) -> dict:
    """Verify email + password for one role and issue a signed access token."""
    user = find_user_by_email(db, payload.email)
    if user is None or user.role != role:
        raise HTTPException(status_code=401, detail="Incorrect email or password for this account type.")
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password for this account type.")
    return _auth_out(user)


@app.post("/auth/register/student", response_model=AuthOut, status_code=201)
def register_student(payload: AuthRegisterRequest, db: Session = Depends(get_db)):
    """Register a new student account (VIT Chennai campus email + password)."""
    return _register_account(db, payload, "student")


@app.post("/auth/login/student", response_model=AuthOut)
def login_student(payload: AuthLoginRequest, db: Session = Depends(get_db)):
    """Sign in as a student and receive an access token."""
    return _login_account(db, payload, "student")


@app.post("/auth/register/volunteer", response_model=AuthOut, status_code=201)
def register_volunteer(payload: AuthRegisterRequest, db: Session = Depends(get_db)):
    """Register a new campus volunteer rider placed at their base block."""
    return _register_account(db, payload, "volunteer")


@app.post("/auth/login/volunteer", response_model=AuthOut)
def login_volunteer(payload: AuthLoginRequest, db: Session = Depends(get_db)):
    """Sign in as a volunteer and receive an access token."""
    return _login_account(db, payload, "volunteer")


@app.post("/auth/register/recycler", response_model=AuthOut, status_code=201)
def register_recycler(payload: AuthRegisterRequest, db: Session = Depends(get_db)):
    """Register a facility operator account authorized to issue final certificates."""
    return _register_account(db, payload, "recycler")


@app.post("/auth/login/recycler", response_model=AuthOut)
def login_recycler(payload: AuthLoginRequest, db: Session = Depends(get_db)):
    """Sign in as a facility operator and receive an access token."""
    return _login_account(db, payload, "recycler")


@app.get("/auth/me", response_model=AuthUserOut)
def auth_me(current_user: User = Depends(get_current_user)):
    """Return the signed-in account profile for the current access token."""
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "role": current_user.role,
        "is_active": current_user.is_active,
    }


@app.get("/locations")
def get_locations(db: Session = Depends(get_db)):
    """Return campus blocks (D1, D2, A, B, C, E) with GeoJSON pins for frontend dropdowns & maps."""
    return {"locations": list_locations(db)}


@app.get("/students", response_model=list[StudentOut])
def get_students(db: Session = Depends(get_db)):
    """List registered campus student profiles for frontend sign-in and account switching."""
    rows = db.scalars(
        select(User).where(User.role == "student").order_by(User.id.asc())
    ).all()
    return [
        {"id": row.id, "name": row.name, "email": row.email, "is_active": row.is_active}
        for row in rows
    ]


@app.post("/students", response_model=StudentOut)
def upsert_student_session(payload: StudentSessionRequest, db: Session = Depends(get_db)):
    """Sign in as an existing student or create a new campus student account."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        if existing.role != "student":
            raise HTTPException(
                status_code=409,
                detail=f"Email '{payload.email}' belongs to a {existing.role} account.",
            )
        if existing.password_hash:
            if not verify_password(payload.password or "", existing.password_hash):
                raise HTTPException(status_code=401, detail="Incorrect password for this student account.")
        elif payload.password:
            existing.password_hash = hash_password(payload.password)
        if payload.name and existing.name != payload.name:
            existing.name = payload.name
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "name": existing.name,
            "email": existing.email,
            "is_active": existing.is_active,
        }

    if not payload.password:
        raise HTTPException(
            status_code=400,
            detail="Choose a password to create your student account. Use the Log In form.",
        )
    created = User(
        name=payload.name,
        email=payload.email,
        role="student",
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(created)
    db.commit()
    db.refresh(created)
    return {
        "id": created.id,
        "name": created.name,
        "email": created.email,
        "is_active": created.is_active,
    }


@app.get("/volunteers")
def get_volunteers(
    block_code: str | None = Query(default=None, description="Optional campus block code e.g. D1"),
    db: Session = Depends(get_db),
):
    """Return all campus volunteers with PostGIS coordinates and optional distance from a block."""
    block = None
    if block_code:
        block = get_block(db, block_code)
        if block is None:
            raise HTTPException(status_code=404, detail=f"Block '{block_code}' not found")
    return {"volunteers": list_volunteers(db, block=block)}


@app.post("/volunteers", response_model=VolunteerOut)
def upsert_volunteer_session(payload: VolunteerSessionRequest, db: Session = Depends(get_db)):
    """Sign in as an existing campus volunteer or register a new volunteer placed near a campus block."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        if existing.role != "volunteer":
            raise HTTPException(
                status_code=409,
                detail=f"Email '{payload.email}' belongs to a {existing.role} account.",
            )
        if existing.password_hash:
            if not verify_password(payload.password or "", existing.password_hash):
                raise HTTPException(status_code=401, detail="Incorrect password for this volunteer account.")
        elif payload.password:
            existing.password_hash = hash_password(payload.password)
        if payload.name and existing.name != payload.name:
            existing.name = payload.name
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "name": existing.name,
            "email": existing.email,
            "is_active": existing.is_active,
        }

    if not payload.password:
        raise HTTPException(
            status_code=400,
            detail="Choose a password to create your volunteer account. Use the Log In form.",
        )
    block = get_block(db, payload.block_code)
    if block is None:
        raise HTTPException(status_code=404, detail=f"Block '{payload.block_code}' not found")

    created = User(
        name=payload.name,
        email=payload.email,
        role="volunteer",
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(created)
    db.flush()
    _set_user_location(db, created.id, payload.block_code)
    db.commit()
    db.refresh(created)
    return {
        "id": created.id,
        "name": created.name,
        "email": created.email,
        "is_active": created.is_active,
    }


@app.patch("/volunteers/{volunteer_id}/availability", response_model=VolunteerOut)
def toggle_volunteer_availability(
    volunteer_id: int,
    is_active: bool = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("volunteer")),
):
    """Allow a signed-in volunteer to go Online or Offline on the dispatch map."""
    if current_user.id != volunteer_id:
        raise HTTPException(status_code=403, detail="You can only change your own availability status.")
    vol = db.get(User, volunteer_id)
    if vol is None or vol.role != "volunteer":
        raise HTTPException(status_code=404, detail=f"Volunteer #{volunteer_id} not found")
    vol.is_active = is_active
    db.commit()
    db.refresh(vol)
    return {
        "id": vol.id,
        "name": vol.name,
        "email": vol.email,
        "is_active": vol.is_active,
    }


@app.get("/recyclers")
def get_recyclers(
    block_code: str | None = Query(default=None, description="Optional block code e.g. D1"),
    category: str | None = Query(default=None, description="Optional device category e.g. battery"),
    max_km: float = Query(default=25.0, ge=1.0, le=200.0),
    db: Session = Depends(get_db),
):
    """List CPCB/TNPCB recyclers with optional distance from a block and category compliance check."""
    block = None
    if block_code:
        block = get_block(db, block_code)
        if block is None:
            raise HTTPException(status_code=404, detail=f"Block '{block_code}' not found")
    return {"recyclers": evaluate_recyclers(db, block=block, category=category, max_km=max_km)}


@app.get("/routing/match")
def routing_match(
    block_code: str = Query(..., description="Campus block code e.g. D1, D2, A, B, C, E"),
    category: str = Query(..., description="Device category e.g. phone, laptop, charger, battery"),
    max_km: float = Query(default=25.0, ge=1.0, le=200.0),
    db: Session = Depends(get_db),
):
    """Find nearest active volunteer (<-> KNN) and nearest compliant CPCB recycler (ST_DWithin)."""
    result = match_pickup_route(db, block_code=block_code, category=category, max_km=max_km)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Block '{block_code}' not found")
    return result


@app.post("/devices/inspect", response_model=VisionInspectionOut)
async def inspect_device_photo(
    student_email: str = Form(..., examples=["aarav@campus.edu"]),
    block_code: str = Form(..., examples=["D1"]),
    notes: str | None = Form(default=None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("student")),
):
    """Upload gadget photo -> pHash duplicate shield -> 2-Pass Gemini Vision -> auto ASSESSED or REJECTED."""
    ensure_email_matches(current_user, student_email, "submit a device")
    image_bytes = await file.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 10 MB).")
    return inspect_and_submit_device(
        db=db,
        student_email=student_email,
        block_code=block_code,
        image_bytes=image_bytes,
        filename=file.filename,
        notes=notes,
    )


@app.post("/devices/inspect/async", response_model=AsyncVisionJobOut)
async def inspect_device_photo_async(
    student_email: str = Form(..., examples=["aarav@campus.edu"]),
    block_code: str = Form(..., examples=["D1"]),
    notes: str | None = Form(default=None),
    file: UploadFile = File(...),
    current_user: User = Depends(require_role("student")),
):
    """Queue pHash + 2-Pass Gemini Vision inspection on Celery worker and return task_id."""
    ensure_email_matches(current_user, student_email, "submit a device")
    image_bytes = await file.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 10 MB).")
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    b64_str = base64.b64encode(image_bytes).decode("ascii")
    task = inspect_device_photo_task.delay(
        student_email=student_email,
        block_code=block_code,
        image_b64=b64_str,
        filename=file.filename,
        notes=notes,
    )
    return {
        "task_id": task.id,
        "status": "QUEUED",
        "message": "Photo inspection queued on Celery worker; poll GET /jobs/{task_id} for verdict.",
    }


@app.post("/devices", response_model=DeviceOut, status_code=201)
def register_device(
    payload: DeviceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("student")),
):
    """List a new gadget, compute documented depreciation value, and match compliant recycler."""
    ensure_email_matches(current_user, getattr(payload, "student_email", None), "register a device")
    return create_device(db, payload)


@app.get("/devices", response_model=list[DeviceOut])
def get_devices(
    status: str | None = Query(default=None, description="Filter by FSM status e.g. LISTED, ASSIGNED"),
    block_code: str | None = Query(default=None, description="Filter by campus block e.g. D1"),
    db: Session = Depends(get_db),
):
    """List devices optionally filtered by status or campus block."""
    return list_devices(db, status=status, block_code=block_code)


@app.get("/devices/{device_id}", response_model=DeviceOut)
def get_device(device_id: int, db: Session = Depends(get_db)):
    """Fetch a single device along with its hash-chained custody timeline."""
    device = get_device_or_404(db, device_id)
    return serialize_device(db, device)


@app.post("/devices/{device_id}/transition", response_model=DeviceOut)
def transition_device_state(
    device_id: int,
    payload: DeviceTransitionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Advance a device along the strict FSM (rejects illegal jumps with 409 Conflict)."""
    ensure_email_matches(current_user, getattr(payload, "actor_email", None), "update this item")
    return apply_device_transition(db, device_id, payload)


@app.get("/devices/{device_id}/qr")
def get_pickup_qr(
    device_id: int,
    format: Literal["png", "json"] = Query(default="png", description="Return scannable PNG image or JSON token"),
    db: Session = Depends(get_db),
):
    """Generate the student's HMAC-signed pickup QR code (PNG image or token JSON)."""
    token, png_bytes = get_device_qr_info(db, device_id)
    if format == "json":
        return {"device_id": device_id, "qr_token": token}
    return Response(content=png_bytes, media_type="image/png")


@app.post("/devices/{device_id}/pickup-verify", response_model=DeviceOut)
def pickup_verify(
    device_id: int,
    payload: PickupVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("volunteer")),
):
    """Verify student QR token or 6-digit OTP at handover and advance ASSIGNED -> PICKED_UP."""
    ensure_email_matches(current_user, payload.volunteer_email, "verify a handover")
    return verify_pickup_handover(db, device_id, payload)


@app.post("/devices/{device_id}/certify", response_model=DeviceOut)
def certify(
    device_id: int,
    payload: CertifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("recycler", "admin")),
):
    """Recycler confirms final disposition and seals AT_RECYCLER -> CERTIFIED."""
    ensure_email_matches(current_user, payload.actor_email, "issue a certificate")
    return certify_device(db, device_id, payload)


@app.get("/verify/{device_id}", response_model=VerifyChainOut)
def verify_certificate(device_id: int, db: Session = Depends(get_db)):
    """Public tamper-evident audit: recomputes all SHA-256 custody hashes from GENESIS."""
    return verify_device_chain(db, device_id)


@app.post("/devices/{device_id}/claim", response_model=ClaimPickupOut)
def claim_pickup(
    device_id: int,
    payload: ClaimPickupRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("volunteer")),
):
    """Volunteer claims an ASSESSED pickup using a Redis lock (SET NX EX) and starts Celery SLA timer."""
    ensure_email_matches(current_user, payload.volunteer_email, "claim a pickup")
    return claim_device_pickup(db, device_id, payload)


@app.get("/devices/{device_id}/live", response_model=LivePickupOut)
def live_pickup_status(device_id: int, db: Session = Depends(get_db)):
    """Read live pickup status & SLA countdown from Redis RAM (with Postgres fallback)."""
    return get_live_device_status(db, device_id)


@app.get("/activity")
def recent_activity(limit: int = Query(default=20, ge=1, le=50)):
    """Return latest real-time pickup & SLA events from Redis feed."""
    return {"events": get_recent_activity(limit=limit)}


@app.get("/jobs/{task_id}", response_model=JobStatusOut)
def job_status(task_id: str):
    """Inspect status/result of a Celery background task by task_id."""
    return get_job_status(task_id)


@app.post("/devices/{device_id}/escalate", response_model=EscalationOut)
def escalate_pickup(
    device_id: int,
    payload: EscalateRequest | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("volunteer")),
):
    """Trigger Timed Escalation Agent manually (releases ASSIGNED -> ASSESSED and picks next volunteer)."""
    ensure_email_matches(current_user, payload.actor_email if payload else None, "escalate a pickup")
    req = payload or EscalateRequest(actor_email=current_user.email)
    return escalate_device_pickup(
        db=db,
        device_id=device_id,
        actor_email=req.actor_email,
        sla_seconds=req.sla_seconds,
        max_escalations=req.max_escalations,
        notes=req.notes,
        raise_on_non_assigned=True,
    )


@app.get("/devices/{device_id}/escalations", response_model=EscalationStateOut)
def escalation_status(device_id: int, db: Session = Depends(get_db)):
    """Inspect escalation retry count, skipped no-show volunteers, and admin-alert status."""
    return get_device_escalation_summary(db, device_id)


@app.post("/health/worker")
def trigger_worker_ping():
    """Queue a test task on Celery worker via Redis."""
    task = ping_task.delay()
    result = task.get(timeout=10)
    return {"worker": "ok", "task_id": task.id, "result": result}

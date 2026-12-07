# What this file does in E-Reclaim:
# Main FastAPI backend server — initializes Postgres/PostGIS tables + demo data on boot,
# serves spatial routing & compliance endpoints, and queues Celery worker jobs.

from contextlib import asynccontextmanager  # Runs setup once when FastAPI boots
import os  # Reads environment variables injected by Docker Compose
from fastapi import Depends, FastAPI, HTTPException, Query  # Core API tools + query validation
from fastapi.middleware.cors import CORSMiddleware  # Lets React (:5173) call API (:8000)
import redis  # Python client for Redis container
from sqlalchemy import text  # Safe raw SQL runner
from sqlalchemy.orm import Session  # Per-request DB session type

from app.db import SessionLocal, get_db, init_db  # DB session & table setup
from app.devices import (
    apply_device_transition,
    create_device,
    get_device_or_404,
    list_devices,
    serialize_device,
)
from app.routing import evaluate_recyclers, get_block, list_locations, match_pickup_route  # PostGIS helpers
from app.schemas import DeviceCreate, DeviceOut, DeviceTransitionRequest  # Pydantic validation schemas
from app.seed import seed_if_empty  # Auto-loads seed data once if DB is empty
from app.worker import ping_task  # Background Celery test task

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
redis_client = redis.from_url(REDIS_URL, decode_responses=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Enable PostGIS, create tables, and seed reference blocks/recyclers if empty."""
    init_db()
    with SessionLocal() as db:
        seed_if_empty(db)
    yield


app = FastAPI(title="E-Reclaim API", version="0.4.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    """Confirm API container is alive."""
    return {"app": "E-Reclaim", "status": "running", "day": 5}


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


@app.get("/locations")
def get_locations(db: Session = Depends(get_db)):
    """Return campus blocks (D1, D2, A, B, C, E) with GeoJSON pins for frontend dropdowns & maps."""
    return {"locations": list_locations(db)}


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


@app.post("/devices", response_model=DeviceOut, status_code=201)
def register_device(payload: DeviceCreate, db: Session = Depends(get_db)):
    """List a new gadget, compute documented depreciation value, and match compliant recycler."""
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
):
    """Advance a device along the strict FSM (rejects illegal jumps with 409 Conflict)."""
    return apply_device_transition(db, device_id, payload)


@app.post("/health/worker")
def trigger_worker_ping():
    """Queue a test task on Celery worker via Redis."""
    task = ping_task.delay()
    result = task.get(timeout=10)
    return {"worker": "ok", "task_id": task.id, "result": result}

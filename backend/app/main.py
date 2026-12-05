# What this file does in E-Reclaim:
# Main FastAPI backend server — initializes our Postgres/PostGIS tables on boot,
# serves API endpoints, and sends slow background tasks to our Celery worker.

from contextlib import asynccontextmanager  # Runs setup code once when FastAPI boots
import os  # Reads environment variables injected by Docker Compose
from fastapi import Depends, FastAPI  # Core web framework + dependency injection
from fastapi.middleware.cors import CORSMiddleware  # Lets React (:5173) call API (:8000)
import redis  # Python client for Redis container
from sqlalchemy import text  # Lets us run safe raw SQL text
from sqlalchemy.orm import Session  # Type hint for per-request DB session

from app.db import engine, get_db, init_db  # Reuse our DB engine, session & table creator
from app.worker import ping_task  # Background Celery test task

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")  # Grab Redis address from .env
redis_client = redis.from_url(REDIS_URL, decode_responses=True)  # Connects to Redis returning strings


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup setup (enable PostGIS & create tables) before accepting HTTP traffic."""
    init_db()  # Ensures PostGIS + all 6 tables exist as soon as api starts
    yield  # App serves requests while paused here


app = FastAPI(title="E-Reclaim API", version="0.2.0", lifespan=lifespan)  # Creates API server with /docs

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Open for local dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    """Confirm API container is alive."""
    return {"app": "E-Reclaim", "status": "running", "day": 3}


@app.get("/health")
def health(db: Session = Depends(get_db)):  # Injects a clean DB session and auto-closes it
    """Verify live connectivity to Postgres (PostGIS) and Redis."""
    db_status = "error"
    postgis_version = None
    redis_status = "error"

    try:
        postgis_version = db.execute(text("SELECT PostGIS_Version();")).scalar()  # Check PostGIS is active
        db_status = "ok"
    except Exception as exc:
        db_status = f"error: {exc}"

    try:
        if redis_client.ping():  # Send PING to Redis container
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


@app.post("/health/worker")
def trigger_worker_ping():
    """Queue a test task on Celery worker via Redis."""
    task = ping_task.delay()
    result = task.get(timeout=10)
    return {"worker": "ok", "task_id": task.id, "result": result}

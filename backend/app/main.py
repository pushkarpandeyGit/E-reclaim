"""E-Reclaim FastAPI entrypoint and container connectivity health checks."""
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import redis
from sqlalchemy import create_engine, text

from app.worker import ping_task

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://reclaim:reclaim_dev_pass@postgres:5432/reclaim_db",
)
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
redis_client = redis.from_url(REDIS_URL, decode_responses=True)

app = FastAPI(title="E-Reclaim API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    """Basic root endpoint confirming API container is serving."""
    return {"app": "E-Reclaim", "status": "running", "day": 2}


@app.get("/health")
def health():
    """Verify live connectivity from api -> postgres (PostGIS) and api -> redis."""
    db_status = "error"
    postgis_version = None
    redis_status = "error"

    try:
        with engine.connect() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
            conn.commit()
            postgis_version = conn.execute(text("SELECT PostGIS_Version();")).scalar()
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


@app.post("/health/worker")
def trigger_worker_ping():
    """Queue a test task on Celery worker via Redis to verify async execution."""
    task = ping_task.delay()
    result = task.get(timeout=10)
    return {"worker": "ok", "task_id": task.id, "result": result}

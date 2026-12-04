# What this file does in E-Reclaim:
# Main FastAPI backend server — receives requests from the React website, talks to
# PostgreSQL (PostGIS) & Redis, and sends slow background tasks to our Celery worker.

import os  # Reads environment variables injected by Docker Compose from .env
from fastapi import FastAPI  # Core web framework for creating API routes
from fastapi.middleware.cors import CORSMiddleware  # Lets React (:5173) talk to API (:8000) safely
import redis  # Python client for talking to our Redis container
from sqlalchemy import create_engine, text  # Connects to Postgres & runs raw SQL text safely

from app.worker import ping_task  # Imports our test background job from worker.py

DATABASE_URL = os.getenv(  # Grab Postgres address from .env (falls back to default if missing)
    "DATABASE_URL",
    "postgresql+psycopg://reclaim:reclaim_dev_pass@postgres:5432/reclaim_db",  # Uses 'postgres' container name
)
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")  # Grab Redis address from .env

engine = create_engine(DATABASE_URL, pool_pre_ping=True)  # Creates reusable DB connection pool (auto-checks alive)
redis_client = redis.from_url(REDIS_URL, decode_responses=True)  # Connects to Redis and returns plain strings

app = FastAPI(title="E-Reclaim API", version="0.1.0")  # Initializes the FastAPI server (auto-generates /docs!)

app.add_middleware(  # Allows our frontend at localhost:5173 to call this API from Chrome
    CORSMiddleware,
    allow_origins=["*"],  # Open during local dev (we tighten this for production)
    allow_credentials=True,
    allow_methods=["*"],  # Allow GET, POST, PUT, DELETE, etc.
    allow_headers=["*"],  # Allow JSON & auth headers
)


@app.get("/")  # Runs when someone visits http://localhost:8000/
def root():
    """Basic root endpoint confirming API container is serving."""
    return {"app": "E-Reclaim", "status": "running", "day": 2}  # Sends JSON back to browser


@app.get("/health")  # Runs when frontend or healthcheck visits http://localhost:8000/health
def health():
    """Verify live connectivity from api -> postgres (PostGIS) and api -> redis."""
    db_status = "error"  # Start pessimistic until DB check passes
    postgis_version = None  # Will hold PostGIS version string once queried
    redis_status = "error"  # Start pessimistic until Redis check passes

    try:
        with engine.connect() as conn:  # Open a connection to the postgres container
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))  # Enable PostGIS map features if not active yet
            conn.commit()  # Save the extension creation
            postgis_version = conn.execute(text("SELECT PostGIS_Version();")).scalar()  # Ask Postgres which PostGIS version is live
            db_status = "ok"  # Mark Postgres healthy!
    except Exception as exc:
        db_status = f"error: {exc}"  # Show exact error if Postgres failed

    try:
        if redis_client.ping():  # Send PING to Redis container and expect PONG
            redis_status = "ok"  # Mark Redis healthy!
    except Exception as exc:
        redis_status = f"error: {exc}"  # Show exact error if Redis failed

    overall = "ok" if db_status == "ok" and redis_status == "ok" else "degraded"  # Both must pass to be 'ok'
    return {
        "status": overall,  # Overall backend health
        "postgres": db_status,  # Postgres connection result
        "postgis_version": postgis_version,  # Confirms spatial map engine is ready
        "redis": redis_status,  # Redis connection result
    }


@app.post("/health/worker")  # Runs when you click "Ping Celery Worker" on the website
def trigger_worker_ping():
    """Queue a test task on Celery worker via Redis to verify async execution."""
    task = ping_task.delay()  # Drops job into Redis queue so Celery worker picks it up
    result = task.get(timeout=10)  # Waits up to 10s for worker container to finish and reply
    return {"worker": "ok", "task_id": task.id, "result": result}  # Returns worker's reply to frontend

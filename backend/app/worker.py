# What this file does in E-Reclaim:
# Background worker setup (Celery) — runs slow AI vision checks & pickup-timeout
# escalation jobs asynchronously so the main website stays fast.

import os  # Reads REDIS_URL from container environment
from celery import Celery  # Task-queue framework that pulls jobs from Redis

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")  # Address of the Redis container

celery_app = Celery(  # Creates the Celery worker app
    "reclaim_worker",
    broker=REDIS_URL,   # Redis stores queued jobs waiting to run
    backend=REDIS_URL,  # Redis stores finished job results temporarily
)


@celery_app.task(name="reclaim.ping")  # Registers this function as a background job named 'reclaim.ping'
def ping_task():
    """Simple task proving Celery worker can receive and complete jobs."""
    return "pong from E-Reclaim worker"  # Sent back to the API when worker completes the job

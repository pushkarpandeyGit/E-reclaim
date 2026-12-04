"""Celery worker configuration and Day 2 connectivity test task."""
import os
from celery import Celery

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

celery_app = Celery("reclaim_worker", broker=REDIS_URL, backend=REDIS_URL)


@celery_app.task(name="reclaim.ping")
def ping_task():
    """Simple task proving Celery worker can receive and complete jobs."""
    return "pong from E-Reclaim worker"

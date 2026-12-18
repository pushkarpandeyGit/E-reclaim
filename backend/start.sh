#!/bin/sh
set -e

# Run Celery in lightweight single-process solo pool so FastAPI + Celery fit cleanly in 512MB free containers
celery -A app.worker.celery_app worker --loglevel=info --pool=solo &

# Run FastAPI in production mode (no --reload) bound to cloud-assigned $PORT
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"

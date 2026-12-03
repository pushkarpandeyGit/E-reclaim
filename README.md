# E-Reclaim — Campus E-Waste Recovery & Compliance Platform

An agentic campus e-waste recovery, routing, and verification system built step-by-step with Docker Compose, PostgreSQL + PostGIS, Redis + Celery, FastAPI, React, and Vision AI.

## Core Architecture
- **Frontend (`web`):** React + Tailwind + Leaflet campus map & QR/OTP handover UI
- **Backend (`api`):** FastAPI + state machine + SHA-256 hash-chained custody trail
- **Async Worker (`worker`):** Celery + Redis for Vision verification & timed volunteer SLA escalation
- **Database (`postgres`):** PostgreSQL + PostGIS for campus coordinates & CPCB registered-recycler verification
- **Cache & Broker (`redis`):** Pickup locks, SLA timers, and Celery task queue

## Progress Log
- **Day 1 (Dec 3):** Docker Desktop & WSL 2 setup, project skeleton & Git repo initialized.

# E-Cycle — Campus E-Waste Recovery & Compliance Platform

An agentic campus e-waste recovery, spatial routing, and verification system built with Docker Compose, PostgreSQL + PostGIS, Redis + Celery, FastAPI, React, Tailwind CSS, and Vision AI.

## Live Deployment
- **Live Web App (Vercel):** https://e-reclaim.vercel.app
- **API Docs / Swagger (Render):** https://e-cycle-api.onrender.com/docs
- **API Health (Render + Supabase + Upstash):** https://e-cycle-api.onrender.com/health *(free tier wakes in ~30–50s after idle sleep)*

## Core Architecture
- **Frontend (`web` / Vercel):** React + Tailwind + OpenStreetMap Leaflet campus map, RBAC workspaces, password visibility toggle & QR/OTP handover UI
- **Backend (`api` / Render):** FastAPI + PBKDF2/HS256 RBAC + state machine + SHA-256 hash-chained custody trail
- **Async Worker (`worker` / Render + Celery):** Celery + Upstash TLS Redis for Vision verification & timed volunteer SLA escalation
- **Database (`postgres` / Supabase):** PostgreSQL + PostGIS for VIT Chennai campus coordinates & CPCB registered-recycler verification
- **Cache & Broker (`redis` / Upstash):** Distributed pickup locks (`SET NX EX`), live SLA timers, and Celery task queue

## Local Quick Start
```bash
cp .env.example .env
docker compose up --build
```
- Web UI: `http://localhost:5173`
- API Health: `http://localhost:8000/health` (API docs: `http://localhost:8000/docs`)

## Progress Log
- **Day 1 (Dec 3):** Docker Desktop & WSL 2 setup, project skeleton & Git repo initialized.
- **Day 2 (Dec 4):** 5-container `docker-compose.yml` running `web`, `api`, `worker`, `postgres` (PostGIS 3.5), and `redis` with live health checks & Celery ping verified.
- **Day 3 (Dec 5):** PostgreSQL + PostGIS spatial schema (`users`, `campus_locations`, `recyclers`, `depreciation_rules`, `devices`, `custody_events`) with `GiST`, `GIN`, and `B-Tree` indexes created and verified.
- **Day 4 (Dec 6):** Added ground-truth seed data (`D1–E Blocks`, Chennai CPCB/TNPCB recyclers, depreciation rules), idempotent `UPSERT` seeder (`seed.py`), and PostGIS spatial routing endpoints (`/locations`, `/recyclers`, `/routing/match`).
- **Day 5 (Dec 7):** Added Pydantic v2 schemas (`schemas.py`), atomic Finite State Machine (`state_machine.py` with `409 Conflict` guard + SHA-256 custody logging), device workflows (`devices.py`), and `POST/GET /devices` + `POST /devices/{id}/transition` endpoints.
- **Day 6 (Dec 9):** Added HMAC-signed pickup QR/OTP verification (`handover.py` + `qrcode[pil]`), locked direct `PICKED_UP`/`CERTIFIED` bypasses in `/transition`, added recycler certification (`POST /devices/{id}/certify`), and built the public SHA-256 hash-chain tamper auditor (`GET /verify/{device_id}`).
- **Day 7 (Dec 10):** Added Redis distributed pickup locks (`SET NX EX` + Lua unlock) and live SLA/activity feed (`redis_store.py`), Celery async SLA checks (`worker.py`), claim workflow (`claims.py`), and `/devices/{id}/claim`, `/devices/{id}/live`, `/activity`, `/jobs/{task_id}` endpoints.
- **Day 8 (Dec 11):** Added Timed Escalation Agent (`escalation.py`) with Redis skip-list/retry limits, exclude-aware PostGIS volunteer matching (`routing.py`), automatic SLA-expiry reassignment in `worker.py`, and `/devices/{id}/escalate` + `/devices/{id}/escalations` endpoints.
- **Day 9 (Dec 12):** Added 3-checkpoint AI Photo Inspector (`vision_agent.py`) with local `pHash` duplicate shield (`imagehash`), 2-Pass Gemini Vision (`gemini-3.5-flash-lite` + `gemini-3.8-flash` / configurable verifier) trap filtering & hazard overrides, and `/devices/inspect` + `/devices/inspect/async` endpoints.
- **Day 10 (Dec 13):** Built 100-photo benchmark (`prepare_benchmark.py` + `run_benchmark.py`) across 60 real gadgets, 25 traps, and 15 cropped/re-saved duplicates (`labels.json`, `BENCHMARK_REPORT.md`); tuned Pass 1/2 prompts & `pHash` threshold (`12` bits), improving Gatekeeper F1 **88.3% → 93.1%** (`90.6%` acc, `96.4%` precision, `20/20` real traps caught), Category Accuracy **75.0% → 88.3%** (`98.1%` among accepted, `10/10` on `audio`/`battery`/`lab_gear`), and **`15/15` (100%)** `pHash` duplicate catch rate (`P50: 7.7s`).
- **Day 11–12 (Dec 14):** Built the React + Tailwind + Leaflet web platform featuring a 3D hardware-recovery hero stack, scroll-driven 3D stage planes, Student AI Inspection intake with `AbortController` cancellation, live QR/OTP passes, Volunteer Dispatch Console (`claim`, live SLA countdown, OTP handover verification, escalate), and watermark-free dark OpenStreetMap campus/corridor telemetry map.
- **Day 13 (Dec 15–16):** Added volunteer facility drop-off (`PICKED_UP → AT_RECYCLER`), CPCB Facility Operations certification (`AT_RECYCLER → CERTIFIED`), Public Tamper-Evident Custody Auditor (`GET /verify/{id}`), stdlib PBKDF2-SHA256 + HS256 JWT role-based auth (`auth.py`), VIT Chennai campus seed coordinates, rebranded UI to **E-Cycle** with custom open-`e` circuit logo, and crafted smooth micro-interactions across every workspace.
- **Day 14 (Dec 17–18):** Completed full end-to-end testing across all RBAC portals (`Student`, `Volunteer`, `Facility`), added background activity/SLA auto-polling, fixed escalation cycle reset on manual pickup re-claim, and added production cloud configs (`db.py`, `worker.py` TLS, `Dockerfile.prod`, `start.sh`, `vercel.json`).
- **Day 15 (Dec 25–26):** Deployed full stack live to **Supabase (PostgreSQL + PostGIS)**, **Upstash (TLS Redis)**, **Render (FastAPI + Celery `--pool=solo`)**, and **Vercel (`VITE_API_URL`)**, added password visibility toggle in `AuthModal`, and verified live end-to-end recovery & SHA-256 certificate export.

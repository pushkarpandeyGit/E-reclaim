# E-Reclaim — 15-Day Syllabus, Day 1 Summary & Cheatsheet

---

## 1. 15-Day Build & Learn Syllabus (Dec 3 → Dec 17)

> **Daily Rhythm (~1.5–2 hrs/day):** Watch/learn the day's concept (20–30 min) → Build & test today's module (60–90 min) → Commit & push to GitHub.

| Day | Date | Status | What We Build | Watch / Learn Topic |
| :---: | :---: | :---: | :--- | :--- |
| **1** | **Dec 3** | ✅ Done | WSL 2 + Docker Desktop setup, Git repo + `E-reclaim` remote | Nana Docker (`0:00 → 1:06:39`) |
| **2** | **Dec 4** | ✅ Done | 5-container `docker-compose.yml` (`web`, `api`, `worker`, `postgis`, `redis`) | Nana Docker (`1:29:49 → 2:04:36` & `2:27:26 → 2:33:03`) |
| **3** | **Dec 5** | ⬜ Next | Postgres + PostGIS schema (`devices`, `hostels`, `recyclers`, `custody_events`) | YouTube: *PostGIS `ST_Distance` tutorial* |
| **4** | **Dec 6** | ⬜ | Load India CPCB registered recycler dataset + campus coordinates + routing | Guided CSV/JSON ingestion into Postgres |
| **5** | **Dec 7** | ⬜ | FastAPI core APIs + strict device state machine (`LISTED → ... → CERTIFIED`) | *CodingwithRoby* — FastAPI + PostgreSQL |
| **6** | **Dec 8** | ⬜ | QR / 6-digit OTP handover + SHA-256 hash-chained `custody_events` + `/verify/{id}` | Guided tamper-evident hash chaining |
| **7** | **Dec 9** | ⬜ | Redis pickup locks (prevent double-booking) + Celery async worker | YouTube: *FastAPI Celery Redis background tasks* |
| **8** | **Dec 10** | ⬜ | Timed Escalation Agent (*Volunteer No-Show* → auto-reassign next volunteer) | Guided SLA timer & retry loop |
| **9** | **Dec 11** | ⬜ | 2-Pass Vision + Verifier Agent + random-photo filter + `pHash` duplicate shield | Gemini Vision structured JSON guide |
| **10** | **Dec 12** | ⬜ | Snap **50–60 real photos** (gadgets + trap photos) & run accuracy benchmark | Guided confusion matrix & eval metrics |
| **11** | **Dec 13** | ⬜ | React + Tailwind **Student App** (upload photo, AI card, QR/OTP pass) | YouTube: *React + Tailwind crash course* |
| **12** | **Dec 14** | ⬜ | React **Volunteer "Dorm-to-Door" Map** + QR/OTP handover confirmation | YouTube: *React Leaflet map tutorial* |
| **13** | **Dec 15** | ⬜ | **Mock Recycler** + Admin *"Chaos Demo"* + Public Certificate Verify page | Guided end-to-end UI wiring |
| **14** | **Dec 16** | ⬜ | Automated `pytest` end-to-end test + fresh `docker compose up --build` check | Clean-machine verification |
| **15** | **Dec 17** | ⬜ | Final `README.md` (Architecture + 50-Photo Benchmark Table) + 30-sec Demo | Portfolio & GitHub polish |

---

## 2. Day 1 Work Done (Dec 3)

- **Studied:** Docker fundamentals (`0:00 → 1:06:39` of TechWorld with Nana's Docker course):
  - Why Docker solves *"Works on my machine"*
  - Containers vs. Virtual Machines & why Windows uses **WSL 2** as a Linux kernel bridge
  - Images (blueprint) vs. Containers (running instance)
  - Core CLI commands (`pull`, `images`, `run`, `ps`, `stop`, `rm`, `logs`, `exec`)
- **Installed & Verified on Laptop:**
  - **WSL 2** (`WSL 3.0.5.0`, kernel `6.18.58.1-1`)
  - **Docker Desktop** (`v4.101.0`, Docker CLI `29.10.1`, Engine running)
  - **Python** (`3.11.9`) & **Git** (`2.52.0`)
- **Project Setup:**
  - Created `reclaim-campus/` with `README.md`, `.gitignore`, and `CHEATSHEET.md`
  - Initialized Git on branch `main` and linked remote `https://github.com/pushkarpandeyGit/E-reclaim.git`

---

## 3. Day 1 Concepts & Commands Cheatsheet

### Mental Model
- **`Dockerfile`** = The recipe (setup instructions).
- **Image** = The read-only blueprint / frozen meal prep box.
- **Container** = The live running box created from an Image. Deleting a Container does **not** delete the Image.
- **Port Mapping (`-p 8000:8000`)** = Connects `LAPTOP_PORT:CONTAINER_PORT` so your browser can reach inside the sealed container.
- **Git vs. GitHub** = Git tracks local code snapshots on your laptop; GitHub hosts those snapshots online.

### Essential Docker Commands
| Command | What It Does |
| :--- | :--- |
| `docker --version` | Check installed Docker CLI version |
| `docker pull <image>` | Download an Image from Docker Hub |
| `docker images` | List all downloaded Images on your laptop |
| `docker run -d --name <name> -p 8000:8000 <image>` | Run a Container in background (`-d`) with name & port |
| `docker run --rm <image>` | Run a test Container and auto-delete it when done |
| `docker ps` | List currently running Containers (`-a` shows stopped too) |
| `docker stop <name>` | Stop a running Container |
| `docker rm <name>` | Delete a stopped Container |
| `docker logs <name>` | View stdout/error logs from inside a Container |
| `docker exec -it <name> sh` | Open a live shell terminal inside a running Container |

### Daily Git Push Routine
```powershell
git add .
git commit -m "Day X: short summary of what was built"
git push
```

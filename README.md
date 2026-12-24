# BriefReady

> **From Vague Requests to Verified Project Clarity.**

BriefReady is a client–freelancer collaboration and requirement intelligence platform that converts unclear client requests into structured, evidence-backed requirements, validated scope boundaries, prioritized risks, consolidated client decisions, versioned project briefs, trackable scope changes, and live readiness monitoring & reports.

## Core Capabilities (All 8 Modules)

1. **Project Workspace & Intake** — Verbatim, immutable storage of the original client request, project metadata, status lifecycle, and per-user ownership isolation.
2. **Requirement Intelligence** — Configurable AI extraction (`gemini`, `groq`, or `openai`-compatible) into `Confirmed`, `Unclear`, `Missing`, and `Review` classifications with ambiguity detection, missing information, and source-phrase verification guardrails.
3. **Requirement Validation & Scope Analysis** — Verbatim whitespace/case-normalized source phrase verification, scope boundary classification (`Confirmed`, `Unclear`, `Proposed assumption`, `Explicitly excluded`), freelancer review snapshots, and audit history.
4. **Project Understanding & Risk Analysis** — Proposed project blueprint (screens, roles, functional areas, user journeys) and editable Risk Radar (`P = Impact × Uncertainty × Dependency`, max 125).
5. **Client Review & Decision Inbox** — Consolidated non-technical client portal via secure SHA-256 hashed public links (`/client-review/:token`) with Accept / Change / Defer, expiry, revocation, and rate limiting.
6. **Project Brief & Approval** — Client response reconciliation separate from original answers, versioned project briefs (sections A–K), secure public approval links (`/brief-approval/:token`), immutability once approved, and print-ready HTML export.
7. **Scope Change Management** — Verbatim change request intake linked to the latest approved brief baseline, deterministic 5-way classification (`added`, `modified`, `removed`, `clarification`, `unclear`), impact analysis, manual commercial & timeline estimates, and public approval links (`/scope-change-review/:token`) supporting full and partial approvals that create traceable new brief versions.
8. **Project Monitoring & Reports** — Live database-backed dashboard, transparent 100-point Project-Definition Readiness indicator (with strict guardrails), deduplicated chronological activity timeline across audit tables, 4 structured reports (`clarity`, `scope_approval`, `risk_readiness`, `activity`), Print/Save as PDF, and formula-injection-safe CSV export.

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM v7, Lucide React, Recharts, Axios
- **Backend:** Python, FastAPI, SQLAlchemy 2.x, Pydantic v2, Alembic, PyMySQL, PyJWT, bcrypt, httpx, pytest
- **Database:** MySQL 8.0 (`briefready`)

## Target Folder Structure

```text
BriefReady/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── pages/
│   │   └── routes/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── utils/
│   ├── alembic/
│   │   └── versions/ (0001 → 0007)
│   ├── tests/
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** 18+ and `npm`
- **Python** 3.11+ (tested on 3.14)
- **MySQL** 8.0 running on `127.0.0.1:3306`

## 1. MySQL Database Setup

Connect to MySQL as an admin user and create the database:

```sql
CREATE DATABASE briefready
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

No hardcoded credentials are stored in the repository. Configure your own user/password in `backend/.env`.

## 2. Backend Setup (Terminal 1)

```powershell
cd C:\BriefReady\backend
```

Copy the environment template and fill in your local values (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Required / supported `backend/.env` variable names:

- `APP_NAME`, `ENVIRONMENT`, `DEBUG`
- `MYSQL_HOST` (`127.0.0.1`), `MYSQL_PORT` (`3306`), `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` (`briefready`)
- Optional override: `DATABASE_URL`
- `JWT_SECRET_KEY` (generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"`)
- `JWT_ALGORITHM` (`HS256`), `ACCESS_TOKEN_EXPIRE_MINUTES` (`15`), `REFRESH_TOKEN_EXPIRE_DAYS` (`7`)
- `REFRESH_COOKIE_NAME`, `COOKIE_SECURE` (`true` in HTTPS production), `COOKIE_SAMESITE` (`lax`)
- `CORS_ORIGINS` (`http://localhost:5173,http://127.0.0.1:5173`)
- `AI_PROVIDER` (`gemini`, `groq`, or `openai`)
- `AI_API_KEY`, `AI_MODEL`, optional `AI_BASE_URL`, `AI_TIMEOUT_SECONDS`, `AI_TEMPERATURE`

Create/verify the Python virtual environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Apply Alembic migrations (`0001` through `0007_scope_change_management`):

```powershell
python -m alembic upgrade head
```

Start the FastAPI backend:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## 3. Frontend Setup (Terminal 2)

```powershell
cd C:\BriefReady\frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Supported `frontend/.env` variable names:

- `VITE_API_BASE_URL` (default: `http://127.0.0.1:8000/api`)
- `VITE_APP_NAME` (`BriefReady`)

Never place MySQL passwords, JWT secrets, or AI provider API keys in `frontend/.env`.

## Local URLs

- **Frontend App:** `http://127.0.0.1:5173`
- **Backend API Health:** `http://127.0.0.1:8000/api/health`
- **Backend Readiness Probe (returns `503` when DB unavailable):** `http://127.0.0.1:8000/api/health/ready`
- **Interactive API Docs (Swagger):** `http://127.0.0.1:8000/docs`
- **Alternative API Docs (ReDoc):** `http://127.0.0.1:8000/redoc`

## Testing & Verification Commands

Backend tests (mocked AI provider + isolated test DB):

```powershell
cd C:\BriefReady\backend
.\.venv\Scripts\Activate.ps1
python -m pytest -v
```

Verify Alembic MySQL DDL offline without modifying a live database:

```powershell
python -m alembic upgrade head --sql
```

Frontend production build:

```powershell
cd C:\BriefReady\frontend
npm run build
```

## Deterministic vs Live AI Features

- **Requires live AI key (`AI_API_KEY`):** Module 2 `POST /api/projects/{project_id}/requirements/analyze` (returns `503` cleanly when unconfigured; never called on page load).
- **Deterministic (works without an AI key):** Validation/evidence verifier, Project Understanding blueprint & Risk Radar generator, Client Review decision generator, Brief A–K structured assembler, Scope Change heuristic classifier/impact/estimate calculator, and Monitoring/Readiness/Reports aggregation.

## Deployment Considerations

- **Frontend SPA Routing:** Serve `frontend/dist` with an SPA fallback rewrite so client-side routes (including `/client-review/:token`, `/brief-approval/:token`, and `/scope-change-review/:token`) resolve to `index.html`.
- **Frontend API URL:** Set `VITE_API_BASE_URL` at build time to your HTTPS backend URL (e.g., `https://api.example.com/api`). Never expose secrets in `VITE_*` variables.
- **Backend Security:** Set `ENVIRONMENT=production`, `COOKIE_SECURE=true`, and a strong random `JWT_SECRET_KEY`. Restrict `CORS_ORIGINS` strictly to your production frontend origin(s).
- **Groq AI Configuration:** When `AI_PROVIDER=groq`, ensure `AI_MODEL` is a valid Groq model (for example `llama-3.3-70b-versatile` — do not leave `gemini-2.5-flash`).
- **Database & Probes:** Run `python -m alembic upgrade head` against MySQL `briefready` during deployment. Point orchestrator readiness checks at `GET /api/health/ready` (`200` when connected, `503` when unavailable).
- **Rate Limiting:** Replace the in-memory `SlidingWindowRateLimiter` with a shared store (e.g., Redis) if deploying multiple API worker instances.
- **Governance Note:** BriefReady's Project-Definition Readiness score measures specification clarity, not actual software development progress. Project briefs are shared reference documents and are not automatically legal contracts.

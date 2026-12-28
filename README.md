# BriefReady

> **From Vague Requests to Verified Project Clarity.**

BriefReady is a full-stack requirement intelligence and project clarity platform for freelancers, agencies, and small development teams. It turns unclear client messages into source-verified requirements, validated scope boundaries, prioritized risks, structured client decisions, immutable approved project briefs, traceable scope changes, indicative project estimates, and live monitoring reports.

---

## Problem Statement

Software projects frequently suffer from scope creep, missed expectations, and billing disputes because work begins from vague emails or chat messages ("make it modern and fast", "add an admin panel", "support online payments"). Important details go unasked, assumptions silently become promises, and nobody can prove what was originally agreed.

BriefReady fixes this by locking the client's original request verbatim, separating **facts from assumptions and missing information**, guiding structured client sign-off through secure public links, and preserving an auditable history across the entire project lifecycle.

---

## Key Features

### All 8 Core Modules

1. **Project Workspace & Intake** — Create, edit, search, filter, and delete projects with confirmation. Original client requests are preserved verbatim and read-only in MySQL (`projects.original_request`). Supports optional client email and WhatsApp phone number.
2. **Requirement Intelligence** — Real AI-powered extraction (`groq`, `gemini`, or `openai`-compatible) into `Confirmed`, `Unclear`, `Missing`, and `Review` classifications, with ambiguity detection, missing-information questions, important decisions, version history, and human review editing. **Strict guardrail:** unsupported `confirmed` items whose `source_phrase` cannot be verified verbatim in the original request are automatically downgraded to `review`.
3. **Requirement Validation & Scope Analysis** — Live whitespace/case-insensitive Unicode source-phrase highlighting, 4-way scope boundaries (`Confirmed scope`, `Unclear scope`, `Proposed assumptions`, `Explicitly excluded`), freelancer review snapshots preserving the original AI interpretation, and audit history.
4. **Project Understanding & Risk Analysis** — Deterministic project blueprint (wireframe templates, proposed screens, explicit vs. proposed roles, functional areas, user journeys) and editable Risk Radar using `Priority = Impact × Uncertainty × Dependency` (1–5 each, max 125).
5. **Client Review & Decision Inbox** — Plain-language client portal served via SHA-256 hashed public links (`/client-review/:token`) with Accept / Change / Defer choices, progress saving, expiry, revocation, link regeneration, and rate limiting. No client login required.
6. **Project Brief & Approval** — Client response reconciliation separate from raw answers, versioned project briefs (sections A–K), secure public approval links (`/brief-approval/:token`), client change requests, immutable approved baselines, and print-ready HTML export.
7. **Scope Change Management** — Verbatim change request intake linked to the latest approved brief baseline, 5-way deterministic classification (`added`, `modified`, `removed`, `clarification`, `unclear`), impact analysis, manual commercial/timeline proposals, and public approval links (`/scope-change-review/:token`) supporting full, partial, or rejected outcomes. New brief versions are created **only after client approval**.
8. **Project Monitoring & Reports** — Real MySQL-backed monitoring dashboard, transparent 100-point Project-Definition Readiness indicator, deduplicated chronological activity timeline from audit tables, 4 structured reports (`clarity`, `scope_approval`, `risk_readiness`, `activity`), Print/Save as PDF, and formula-injection-safe CSV export.

### Three Round 2 Improvements (Delivered in Round 3)

1. **Multilingual AI Requirement Analysis (English, Hindi & Marathi)** — Select `English`, `हिन्दी (Hindi)`, or `मराठी (Marathi)` when running analysis. All generated descriptions, ambiguities, missing questions, and decisions are produced in the selected language while keeping JSON enums normalized, preserving the **original client request untouched**, and verifying exact verbatim `source_phrase` quotes using Unicode-safe normalization.
2. **Email & WhatsApp Notification Integration** — Real backend-only notification service supporting **Email** (`smtp` or `resend`) and **WhatsApp** (`meta` Cloud API or `twilio`) for client review invitations, clarification requests, brief approval notifications, and scope change notifications. Delivery attempts are recorded in MySQL `notification_logs`. When external credentials are not configured, BriefReady honestly reports `not_configured` and never fakes delivery success.
3. **Advanced Project Estimation** — Bottom-up indicative estimation derived from real saved requirements and scope items: Low / Expected / High effort hours, working-day duration, optional approximate cost (computed only when you provide an hourly rate — never invented), module-wise breakdown chart & table, complexity classification, high-effort item flagging (≥18h), explicit assumptions, uncertainty warnings (missing items excluded from confirmed baseline hours), manual overrides, and versioned estimation history in MySQL.

---

## Architecture

```mermaid
flowchart LR
    U[Freelancer / Judge] --> FE[React 19 + Vite + Tailwind v4]
    C[Client via Public Link] --> FE
    FE -->|REST JSON + JWT / HttpOnly Cookie| API[FastAPI Backend]
    API --> AUTH[Auth & Demo Workspace Isolation]
    API --> AI[AI Provider Layer<br/>Groq / Gemini / OpenAI]
    API --> NOTIF[Notification Service<br/>SMTP / Resend / Meta / Twilio]
    API --> EST[Estimation & Monitoring Engines]
    API --> DB[(MySQL 8.0<br/>SQLAlchemy 2.x + Alembic)]
```

---

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM v7, Axios, Lucide React, Recharts, Framer Motion
- **Backend:** Python 3.11+, FastAPI, SQLAlchemy 2.x, Pydantic v2, Alembic, PyMySQL, PyJWT, bcrypt, httpx, pytest
- **Database:** MySQL 8.0 only (`utf8mb4`)
- **Typography & Identity:** Warm alabaster canvas, white content surfaces, deep ink typography, restrained indigo accents (`Plus Jakarta Sans`, `Instrument Serif`, `JetBrains Mono`)

---

## Dedicated Judge Demo Account

Judges can evaluate BriefReady immediately with **no OTP, no Terms checkbox, and no manual registration**:

- Click **"Try Demo Account"** directly on the `/login` page (credentials are also displayed on the login page).
- Default credentials (configurable via `backend/.env`):
  - **Email:** `demo@briefready.app`
  - **Password:** `BriefReadyDemo2026!`
- **How it works safely:**
  - `POST /api/auth/demo-login` runs the idempotent demo seed (`app/scripts/seed_demo.py`) if needed and issues a **real JWT + HttpOnly refresh cookie** session.
  - The demo user has `role="demo"` and `is_demo=True` and is completely isolated from all private user accounts via server-side `Project.user_id == current_user.id` filtering.
  - A realistic sample project (`DEMO-GLF01` — *GreenLeaf Organic Storefront (Sample)*) is seeded once with requirements, ambiguities, missing info, scope boundaries, blueprint, risk radar, and an indicative estimate.
- Manual repeatable seed command:

```powershell
cd C:\BriefReady\backend
.\.venv\Scripts\python.exe -m app.scripts.seed_demo
```

---

## Local Setup & Installation

### Prerequisites

- **Node.js** 18+ and `npm`
- **Python** 3.11+
- **MySQL** 8.0 running on `127.0.0.1:3306`

### 1. Create MySQL Database

```sql
CREATE DATABASE briefready
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Backend Setup

```powershell
cd C:\BriefReady\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with your local MySQL credentials, a strong random `JWT_SECRET_KEY`, and your AI provider key.

Generate a secure `JWT_SECRET_KEY`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Apply Alembic migrations (`0001` through `0008_round3_features`):

```powershell
python -m alembic upgrade head
```

Optionally seed the demo workspace immediately:

```powershell
python -m app.scripts.seed_demo
```

Start the FastAPI backend:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup

```powershell
cd C:\BriefReady\frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. API Swagger docs are available at `http://127.0.0.1:8000/docs`.

---

## Environment Variables (`backend/.env`)

| Variable | Purpose | Required |
|---|---|---|
| `DATABASE_URL` or `MYSQL_*` | MySQL 8.0 connection (`mysql+pymysql://...`) | Yes |
| `JWT_SECRET_KEY` | Strong random signing secret for access/refresh JWTs | Yes |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | Yes |
| `FRONTEND_BASE_URL` | Public frontend origin used in notification links | Recommended |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | Set `true` and `none` for cross-origin HTTPS production | Production |
| `DEMO_ACCOUNT_ENABLED` | Enable/disable judge demo login (`true` by default) | Optional |
| `DEMO_ACCOUNT_EMAIL` / `DEMO_ACCOUNT_PASSWORD` | Dedicated isolated demo account credentials | Optional |
| `AI_PROVIDER` | `groq`, `gemini`, or `openai` | For AI analysis |
| `AI_API_KEY` | Backend-only API key for the chosen provider | For AI analysis |
| `AI_MODEL` | Model name (defaults automatically per provider if unset: `openai/gpt-oss-120b` for Groq, `gemini-2.5-flash` for Gemini, `gpt-4o-mini` for OpenAI) | Optional |
| `EMAIL_PROVIDER` | `smtp` or `resend` | For Email sending |
| `EMAIL_FROM` | Verified sender email address | For Email sending |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_TLS` | SMTP credentials (e.g., Gmail App Password, Brevo, SendGrid) | If `EMAIL_PROVIDER=smtp` |
| `RESEND_API_KEY` | Resend API key | If `EMAIL_PROVIDER=resend` |
| `WHATSAPP_PROVIDER` | `meta` or `twilio` | For WhatsApp sending |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp Cloud API credentials | If `WHATSAPP_PROVIDER=meta` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | Twilio WhatsApp credentials | If `WHATSAPP_PROVIDER=twilio` |

Frontend (`frontend/.env`) only accepts public non-secret values:

- `VITE_API_BASE_URL` (e.g., `http://127.0.0.1:8000/api`)
- `VITE_APP_NAME=BriefReady`

**Never place API keys, passwords, or JWT secrets in `frontend/.env`.**

---

## Estimation Methodology

BriefReady's Project Estimation module is **100% transparent and deterministic** — every estimate is explicitly labeled as indicative and never invents a price:

- **Base complexity rubric per requirement:**
  - `Low`: 6h (focused UI / straightforward item)
  - `Medium`: 10h (standard CRUD, auth, catalog, forms)
  - `High`: 18h (payments, dashboards, integrations, notifications, roles, booking, tracking)
  - `Very High`: 28h (marketplaces, real-time chat/video, ML/AI, multilingual, billing engines)
- **Uncertainty multiplier bands by classification:**
  - `confirmed`: 0.90× – 1.15×
  - `review`: 0.90× – 1.30×
  - `unclear`: 0.85× – 1.50×
  - `missing`: **Excluded from confirmed baseline hours** and surfaced explicitly in `unconfirmed_warnings`.
- **Standard Setup, QA & Deployment module:** +14h baseline (6h architecture/DB/env + 8h testing/release).
- **Contingency buffer:** User-configurable (default `20%`) applied to expected and high totals.
- **Working-day duration:** `ceil(total_hours / hours_per_day)` (default `6.0` hours/day).
- **Cost range:** Calculated strictly when the user supplies an `hourly_rate`; otherwise returned as `null`.
- **Manual adjustments:** Freelancers can override any module's expected hours, rate, pace, or contingency with an audit note.

---

## Database Migrations & Testing Commands

### Migrations

```powershell
cd C:\BriefReady\backend
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic heads
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic upgrade head --sql   # Offline DDL preview
```

### Automated Tests

```powershell
cd C:\BriefReady\backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build

```powershell
cd C:\BriefReady\frontend
npm run build
```

---

## Render Deployment

This repository includes a ready-to-use `render.yaml` Blueprint, `backend/Procfile`, and `frontend/public/_redirects` for SPA fallback routing (required for `/client-review/:token`, `/brief-approval/:token`, and `/scope-change-review/:token`).

1. **MySQL Database:** Provision a hosted MySQL 8.0 database (e.g., Aiven, Railway, PlanetScale-compatible MySQL, or AWS RDS). Copy its `mysql+pymysql://...` URI.
2. **Backend Service (`briefready-api`):**
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health check path: `/api/health/ready`
   - Set `DATABASE_URL`, `CORS_ORIGINS` (your Render frontend HTTPS URL), `FRONTEND_BASE_URL`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and optional Email/WhatsApp credentials.
3. **Frontend Static Site (`briefready-frontend`):**
   - Root directory: `frontend`
   - Build command: `npm ci && npm run build`
   - Publish directory: `dist`
   - Rewrite rule: `/* -> /index.html` (also provided via `public/_redirects`)
   - Set `VITE_API_BASE_URL=https://<your-backend-url>.onrender.com/api`

---

## Known Limitations

- **External Notification Credentials:** Email and WhatsApp sending require real backend credentials (`SMTP_*` / `RESEND_API_KEY` and `WHATSAPP_*` / `TWILIO_*`). Without them, delivery attempts honestly return and log `not_configured`.
- **Rate Limiter:** Public token endpoints use an in-memory sliding-window rate limiter. For multi-worker horizontal scaling, back it with Redis.
- **Indicative Estimates & Governance:** Estimates are planning guides, not binding quotes. Project-Definition Readiness measures specification clarity (not software development progress). Briefs are shared reference documents, not automatically legal contracts.
- **Live AI Provider Dependency:** Requirement extraction requires an active API key and internet access to the configured LLM provider. Deterministic modules (validation, blueprint, risks, client review, brief assembly, scope changes, estimation, and monitoring) work fully without an AI key.

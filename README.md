# CivicLens AI

**Turning Citizen Voices into Intelligent Civic Action**

[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20JSX%20%2B%20Vite-1D4ED8)](package.json)
[![Backend](https://img.shields.io/badge/Backend-Python%20%2B%20Django%205%20%2B%20DRF-0F766E)](requirements.txt)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-336791)](backend/config/settings.py)
[![Deployment](https://img.shields.io/badge/Budget-%E2%82%B90%20Free%20Tier-15803D)](render.yaml)

CivicLens AI is a full-stack citizen complaint triage and municipal intelligence platform built for **Tech Habba 2.0 — Prompt to Product**. It transforms unstructured neighborhood complaints—submitted as free text in English or regional languages, street photographs, or both—into structured, explainable, priority-ranked, and department-routed municipal tickets.

---

## Table of Contents

- [Problem Statement & Purpose](#problem-statement--purpose)
- [Solution & Key Features](#solution--key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Folder Structure](#project-folder-structure)
- [Installation & Local Setup](#installation--local-setup)
- [Environment Variables & API Configuration](#environment-variables--api-configuration)
- [Testing & Verified Results](#testing--verified-results)
- [Free Deployment Instructions (₹0)](#free-deployment-instructions-0)
- [Demo & Repository Links](#demo--repository-links)
- [Future Improvements](#future-improvements)
- [AI Development & Deployment Prompt](#ai-development--deployment-prompt)

---

## Problem Statement & Purpose

Municipal desks receive thousands of unstructured citizen complaints covering potholes, overflowing waste, water main leaks, broken streetlights, fallen trees, and blocked storm drains. Conventional portals fail in practice because:

1. **Unstructured Intake**: Free-text citizen messages and smartphone photos require slow manual reading before crew dispatch.
2. **Language Barriers**: Complaints arrive in regional scripts or Romanized speech (such as Hinglish), delaying comprehension.
3. **Buried Safety Hazards**: Chronological queues bury urgent life-safety threats (exposed live wires, downed trees across traffic lanes) behind routine upkeep.
4. **Misrouting & Duplicate Noise**: Citizens rarely know the responsible department, and overlapping reports flood officer queues.

CivicLens AI bridges citizen intake and municipal command operations so urgent public hazards surface first with transparent reasoning.

---

## Solution & Key Features

### Five Connected Pages

| Route | View | Core Capabilities |
|---|---|---|
| `/` | **Editorial Civic Landing** | Hero overview, live database metrics strip, side-by-side raw-to-structured transformation proof, Intelligence Engine breakdown, and core capabilities. |
| `/report` | **Citizen Complaint Portal** | Free-text English/regional intake (`0–4000` chars), optional landmark and language hint, drag-and-drop JPEG/PNG/WebP upload (`<= 5 MB`), one-click sample photos and scenarios, 4-step live AI processing tracker, and ticket ID lookup. |
| `/analysis/:ticketId` | **Citizen AI Analysis Receipt** | Instant ticket confirmation, copyable `CL-YYYY-NNNN` ID, severity & confidence meter, plain-English severity reason, risk factors, advisory action, verbatim preserved original text, Duplicate Radar links, and visual observations. |
| `/dashboard` | **Municipal Command Center** | Interactive severity KPI cards, 5-stage status overview strip, live search + 4-way filters, strict `Critical → High → Medium → Low` queue sorting, mobile card view + desktop table, Recharts category chart, clickable department workload bars, and formula-safe CSV export. |
| `/tickets/:ticketId` | **Officer Ticket Workspace** | Full evidence dossier, Duplicate Radar comparison, status (`Submitted`, `Under Review`, `Assigned`, `In Progress`, `Resolved`) & department reassignment controls, officer notes, and immutable chronological audit timeline. |

### CivicLens Intelligence Engine

- **Multilingual Complaint Intelligence**: Understands English, regional scripts, and Romanized local speech while preserving original citizen wording verbatim alongside clear English summaries.
- **Visual Complaint Intelligence**: Inspects uploaded street photographs via Google Gemini Vision and reports grounded observations or explicit uncertainty when images are ambiguous.
- **Explainable Priority Intelligence**: Pairs `Critical`, `High`, `Medium`, or `Low` severity with a one-line explanation, risk factors, calibrated confidence score, and uncertainty disclosure.
- **Duplicate Radar**: Compares new complaints against up to 30 recent tickets, verifies candidate ticket IDs against real database records, and flags matches for officer review without auto-merging or deleting reports.
- **Recommended Civic Action**: Suggests one concrete next field step labeled clearly as advisory pending officer verification.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, JavaScript (JSX), HTML5, CSS3, Vite 8, React Router v7, Tailwind CSS v4, Recharts, Lucide React |
| **Backend** | Python 3.12+, Django 5, Django REST Framework, `django-cors-headers`, WhiteNoise, Gunicorn |
| **Database** | PostgreSQL (via `DATABASE_URL` and Django ORM, with `UploadedMedia` persistent image storage; SQLite fallback only for isolated local unit testing when `DEBUG=true`) |
| **AI Engine** | Google Gemini via `google-genai` (`gemini-4-hydrogen` primary with automatic transient failover to `gemini-3.1-flash-lite`) |

---

## System Architecture

```text
+-------------------------------------------------------------------+
|               Browser Client — React + JavaScript SPA             |
|        /  |  /report  |  /analysis/:id  |  /dashboard  | /tickets/:id
+---------------------------------+---------------------------------+
                                  | JSON REST API (/api/*) + CORS
                                  v
+-------------------------------------------------------------------+
|               Django REST Framework API (backend/)                |
|  - Input bounds & magic-byte JPEG/PNG/WebP upload verification    |
|  - Strict /api/* 404 JSON isolation & security headers            |
|  - Concurrency-safe CL-YYYY-NNNN sequence generation              |
+-------------------+---------------------------+-------------------+
                    |                           |
                    v                           v
+-----------------------------------+  +----------------------------+
| backend/civiclens/gemini.py       |  | PostgreSQL + Django ORM    |
| - Server-side google-genai SDK    |  | - Complaint records        |
| - Strict JSON responseSchema      |  | - TicketHistory audit log  |
| - 12s timeout & transient failover|  | - UploadedMedia byte store |
| - Duplicate ID DB verification    |  | - Strict P1->P4 SQL sort   |
+-----------------------------------+  +----------------------------+
```

---

## Project Folder Structure

```text
civiclens-ai/
├── .github/workflows/verify.yml       # CI pipeline (Node checks, Django + PostgreSQL tests, Docker)
├── backend/
│   ├── config/
│   │   ├── settings.py                # Django, PostgreSQL, CORS/CSRF, WhiteNoise & security config
│   │   ├── urls.py                    # /api/* routing + SPA index.html fallback
│   │   └── wsgi.py                    # Gunicorn WSGI entrypoint
│   └── civiclens/
│       ├── management/commands/
│       │   ├── import_legacy.py       # Read-only legacy SQLite import utility
│       │   └── seed_demo.py           # Idempotent 6-ticket demo data seeder
│       ├── migrations/
│       │   ├── 0001_initial.py        # Complaint & TicketHistory schema
│       │   └── 0002_uploadedmedia.py  # Persistent UploadedMedia image storage
│       ├── gemini.py                  # Server-side Gemini multimodal/multilingual triage
│       ├── middleware.py              # nosniff & Referrer-Policy security headers
│       ├── models.py                  # Complaint, TicketHistory, UploadedMedia ORM models
│       ├── tests.py                   # Django API, upload, security & failover test suite
│       ├── urls.py                    # /api/health, /stats, /complaints, /uploads endpoints
│       └── views.py                   # DRF API views, validation & atomic transactions
├── docs/demo-link.md                  # Verified submission link registry
├── src/
│   ├── assets/images/                 # Civic hero & sample street issue photographs
│   ├── components/                    # Navbar, Footer, SafeImage
│   ├── lib/                           # api.js (VITE_API_BASE_URL + fetch), format.js
│   ├── pages/                         # LandingPage, ReportPage, AnalysisResultPage, DashboardPage, TicketDetailsPage
│   ├── App.jsx                        # Route definitions & lazy-loaded pages
│   ├── constants.js                   # Civic categories, severities, departments, statuses
│   ├── index.css                      # Design tokens & responsive styles
│   └── main.jsx                       # React entry point
├── tests/
│   ├── frontend.test.mjs              # Node unit tests for constants, formatting & API client
│   └── integration_smoke.py           # Live local HTTP SPA + API end-to-end smoke test
├── .env.example                       # Documented environment variable template
├── Dockerfile                         # Multi-stage Vite + Python/Django production container
├── manage.py                          # Django CLI entrypoint
├── package.json                       # Frontend dependencies & scripts
├── render.yaml                        # ₹0 Render Free Web Service blueprint
├── requirements.txt                   # Python dependencies
├── TESTING_REPORT.md                  # Detailed QA execution evidence
├── vercel.json                        # Vercel SPA rewrite & security headers
└── vite.config.js                     # Vite 8 + Tailwind CSS v4 + asset copy config
```

---

## Installation & Local Setup

### Prerequisites

- Python 3.12+
- Node.js 20+ (verified on Node 24) and npm
- PostgreSQL connection string (`DATABASE_URL`) for production or PostgreSQL local testing
- A valid `GEMINI_API_KEY` for live AI complaint submissions

### Setup Steps

```bash
git clone https://github.com/Beebijan-cse/civiclens-ai.git
cd civiclens-ai

# 1. Install frontend dependencies
npm install

# 2. Create and activate Python virtual environment
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# 3. Configure environment variables
cp .env.example .env
# Edit .env and add GEMINI_API_KEY (and DATABASE_URL for PostgreSQL)

# 4. Run database migrations and optional demo seeding
python manage.py migrate
python manage.py seed_demo

# 5. Start Django API (Terminal 1)
python manage.py runserver 127.0.0.1:8000

# 6. Start Vite dev server (Terminal 2)
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to Django at `http://127.0.0.1:8000`.

---

## Environment Variables & API Configuration

Defined in [`.env.example`](.env.example). Never commit `.env` or secret keys.

| Variable | Scope | Description |
|---|---|---|
| `GEMINI_API_KEY` | Backend | Server-side Google Gemini API key. Never exposed to browser bundles. |
| `DJANGO_SECRET_KEY` | Backend | Cryptographic signing key (50+ random chars required when `DJANGO_DEBUG=false`). |
| `DJANGO_DEBUG` | Backend | `true` locally; must be `false` in production. |
| `DJANGO_ALLOWED_HOSTS` | Backend | Comma-separated hostnames (e.g. `.onrender.com`). |
| `DATABASE_URL` | Backend | PostgreSQL connection URL (required when `DJANGO_DEBUG=false`). |
| `DJANGO_CORS_ALLOWED_ORIGINS` | Backend | Comma-separated frontend origins allowed to call the API (e.g. your Vercel URL). |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Backend | Comma-separated trusted origins for CSRF protection. |
| `VITE_API_BASE_URL` | Frontend | Deployed Django backend base URL (no trailing slash). Leave empty in local Vite dev. |

### API Endpoints

| Method & Endpoint | Description |
|---|---|
| `GET /api/health` | Verifies API and database connectivity (`SELECT 1`). |
| `GET /api/stats` | Returns totals, severity/category/department/status breakdowns, and 5 most recent tickets. |
| `GET /api/complaints` | Returns priority-sorted (`Critical → High → Medium → Low`) filtered complaints. |
| `POST /api/complaints` | Validates text/image bytes, runs Gemini triage, persists ticket + `CREATED` audit entry + `UploadedMedia`. |
| `GET /api/complaints/:ticketId` | Returns full ticket details, enriched Duplicate Radar matches, and `history`. |
| `PATCH /api/complaints/:ticketId` | Updates `status`, `department`, and/or adds officer `note` with atomic `TicketHistory` logging. |
| `GET /api/uploads/:filename` | Serves validated images from disk or PostgreSQL `UploadedMedia` fallback with `nosniff` and `CSP: default-src 'none'`. |

---

## Testing & Verified Results

Run all local checks:

```bash
# Frontend unit tests + Vite production build
npm run check

# Backend syntax, system checks, migration check & Django test suite
python -m compileall -q backend manage.py
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test backend.civiclens -v 2

# Live local HTTP SPA + API smoke test
python tests/integration_smoke.py
```

### Verified Local Execution Summary

| Check | Status | Observed Result |
|---|---|---|
| Frontend unit tests (`npm test`) | **PASS** | 4/4 tests passed (`constants`, `format`, `apiUrl`/`resolveMediaUrl`, `api.js` request & HTML rejection handling). |
| Frontend production build (`vite build`) | **PASS** | Built code-split `dist/` bundle in `3.21s` (`2279` modules, `0` bundle size warnings). |
| Django system & deploy security checks | **PASS** | `manage.py check` and `manage.py check --deploy` (`DJANGO_DEBUG=false` with test secret) returned `0` issues. |
| Django API & security test suite | **PASS** | `16/16` tests passed (priority sort, filters, audit PATCH, input boundaries, magic-byte validation, path-traversal 400/404 isolation, `UploadedMedia` fallback, Gemini failover mock, CORS headers, `seed_demo` idempotency). |
| Live HTTP integration smoke test | **PASS** | `tests/integration_smoke.py` verified `/`, `/report`, `/dashboard`, `/analysis/CL-2026-0002`, `/tickets/CL-2026-0002`, sample JPEG asset, `/api/health`, `/api/stats`, `/api/complaints`, and `PATCH`. |
| Dependency security audit (`npm audit`) | **PASS** | `0` vulnerabilities reported across 163 packages. |
| Live PostgreSQL cloud DB, Gemini API & hosted deployment | **NOT TESTED** | Requires live `DATABASE_URL`, `GEMINI_API_KEY`, and official Vercel/Render/Neon account authorization. |

See [`TESTING_REPORT.md`](TESTING_REPORT.md) for the complete QA matrix.

---

## Free Deployment Instructions (₹0)

This project is configured exclusively for **₹0 ($0/month)** tiers with **no credit card or billing activation required**:

1. **Frontend — Vercel Hobby (₹0)**:
   - Preserves the existing deployed Vercel frontend project/URL without replacing the domain.
   - [`vercel.json`](vercel.json) provides SPA route rewrites and security headers.
   - Set `VITE_API_BASE_URL` in Vercel Project Environment Variables to your deployed Django backend URL.
2. **PostgreSQL — Neon Serverless Free Tier (₹0)**:
   - Permanent free tier (no credit card, 1 GB storage, 100 CU-hours/month, scales to zero after 5 minutes of inactivity and auto-wakes on request).
   - Copy the Neon `DATABASE_URL` connection string.
3. **Django Backend — Render Free Web Service (₹0)**:
   - [`render.yaml`](render.yaml) uses `plan: free` (`runtime: docker`, `autoDeployTrigger: off`, `healthCheckPath: /api/health`).
   - Free-tier constraints: spins down after 15 minutes of inactivity (`~30–60s` cold start) and uses an ephemeral container filesystem—mitigated by storing uploaded photos in PostgreSQL (`UploadedMedia`).
   - Configure `DATABASE_URL`, `GEMINI_API_KEY`, `DJANGO_CORS_ALLOWED_ORIGINS`, and `DJANGO_CSRF_TRUSTED_ORIGINS` in Render Environment Variables.

---

## Demo & Repository Links

- **GitHub Repository**: https://github.com/Beebijan-cse/civiclens-ai
- **Detailed Technical Docs**: [`PROJECT_DOCUMENTATION.md`](PROJECT_DOCUMENTATION.md)
- **Prompt Engineering Log**: [`PROMPT_LOG.md`](PROMPT_LOG.md)
- **QA Verification Report**: [`TESTING_REPORT.md`](TESTING_REPORT.md)
- **Live Submission Links**: [`docs/demo-link.md`](docs/demo-link.md)

---

## Future Improvements

- Role-based Municipal SSO authentication with department-scoped officer queues.
- Interactive GIS ward map with coordinate pin-dropping and EXIF geotag parsing.
- `pgvector` semantic similarity search for Duplicate Radar across 100k+ historical tickets.
- Automated citizen SMS/WhatsApp notifications triggered on `TicketHistory` status transitions.

---

### AI Development & Deployment Prompt

"Once all testing is successfully completed and all critical errors are fixed, proceed directly with deployment using a genuinely free hosting option (₹0). I authorize you to use the necessary access and permissions I provide through official authorization flows. Configure the backend, PostgreSQL database, environment variables, and frontend deployment. Preserve my existing frontend URL. Verify the live application, API, database connection, and all major features after deployment. If a free platform has limitations, choose another genuinely free alternative. Do not activate billing, paid plans, or trials. Do not ask for routine confirmations. Deploy only after tests pass and report the final live URL and deployment status."

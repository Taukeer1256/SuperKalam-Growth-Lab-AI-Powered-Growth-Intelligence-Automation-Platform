# SuperKalam Growth Lab — AI-Powered Growth Intelligence & Automation Platform

> **Independent Proof-of-Work Project**: Built independently as a portfolio & product-thinking project for a **Growth & Marketing Internship (Internship to PPO)** application. Not affiliated with, endorsed by, or representing SuperKalam. All growth analytics metrics are **synthetic demonstration data**, and all 15 seeded growth experiments remain in **`Proposed`** status.

---

## Key Capabilities & 16 Modules

1. **Executive Growth Overview (`/`)** — 16 dynamically calculated KPIs (Visitors, Signups, Activated, DAU, MAU, Signup CVR, Activation %, D1/D7/D30 Retention, CAC, LTV, Free-to-Paid %, MRR, Churn %, Referral %) with period comparisons, trend charts, funnel summary, and CSV export.
2. **Growth Analytics & Unit Economics (`/analytics`)** — MRR/ARR, ARPU, LTV:CAC ratio, payback months, and revenue vs spend breakdown.
3. **Acquisition Analytics (`/acquisition`)** — 7 illustrative channels (Organic Search, YouTube, Instagram, Direct, Referrals, Email, Paid) + interactive **UTM Campaign URL Builder** + calculated recommendations.
4. **Retention & Cohort Analytics (`/retention`)** — DAU/WAU/MAU trends, D0–D45 retention curve, weekly cohort heatmap, study duration & frequency histograms, and ethical retention interventions (zero dark patterns).
5. **AARRR Conversion Funnel & Simulator (`/funnel`)** — 5-stage funnel, automatic largest-bottleneck detection, and interactive conversion simulator (explicitly labeled as hypothetical projections).
6. **AI Content Studio (`/content-studio`)** — 10 UPSC content formats via local Ollama (`qwen2.5:3b`) or transparent template demo fallback, inline editing, approval/rejection queue, calendar view, Wikimedia optional context, and `.md`/`.csv` exports.
7. **UPSC Readiness Assessment (`/assessment`)** — Zero-PII public acquisition prototype sampling balanced questions from a 35-item original UPSC bank (7 GS subjects), instant topic breakdowns & explanations, 1-click study plan handoff, and live local funnel telemetry.
8. **AI Study Plan Generator (`/study-plan`)** — Editable 7-day & 30-day schedules with breaks, quizzes, and milestones calibrated to available hours and diagnostic weak topics.
9. **Growth Experiment Tracker (`/experiments`, `/experiments/[id]`)** — Full CRUD + Kanban & Table views + ICE (`Impact × Confidence × Ease`) ranking seeded with 15 **`Proposed`** experiments + CSV export.
10. **A/B Testing Lab (`/ab-testing`)** — SciPy/NumPy two-proportion Z-test, Fisher's exact test, confidence intervals, power-based sample size calculator, small-sample warnings, and business vs statistical significance guidance.
11. **AI Growth Copilot (`/copilot`)** — Metric-grounded analyst chat querying SQLite data via controlled backend functions, separating observed data from growth hypotheses.
12. **Competitor Intelligence (`/competitors`)** — Structured comparison of SuperKalam, Unacademy, Physics Wallah, Testbook, StudyIQ, and Vision IAS with source URLs, dates, verification statuses, and editable research templates.
13. **Growth Strategy & 20-Section Teardown (`/strategy`)** — Founder-ready teardown and 30-day roadmap with Markdown & print/PDF export.
14. **n8n Automations (`/automations`)** — 5 importable n8n workflow JSON blueprints + consent-verified dry-run simulator and audit logs.
15. **Growth Reporting (`/reports`)** — Daily, weekly, and monthly snapshot compiler with Markdown, CSV, and print exports.
16. **Settings & System Health (`/settings`)** — Ollama connectivity inspector, model selector, Wikimedia toggle, security guardrails overview, and repeatable database reseed trigger.

---

## Architecture Overview

```mermaid
flowchart LR
    Browser["Browser (Desktop / Mobile)"] --> Frontend["Next.js App Router + Tailwind + Recharts (:3000)"]
    Frontend -->|REST JSON| Backend["FastAPI + Pydantic + Rate Limiter (:8000)"]
    Backend --> Services["Modular Domain Services\n(Analytics, AI, Experiments, Assessment, Study Plan, A/B, Copilot, Research, Reports)"]
    Services --> DB[("SQLite growthlab.db\n(PostgreSQL Compatible)")]
    Services -->|"Optional Local AI"| Ollama["Ollama localhost:11434 (qwen2.5:3b)"]
    Services -.->|"Offline Fallback"| Demo["Transparent Rule/Template Fallback"]
    n8n["Optional Self-Hosted n8n (:5678)"] <-->|Webhooks & REST| Backend
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) for full details.

---

## Reproducible Local Setup (Zero Paid APIs)

### 1. Clone & Configure Environment
```bash
cp .env.example .env
```

### 2. Start Backend (FastAPI + SQLite)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m scripts.seed --reset
uvicorn app.main:app --reload --port 8000
```

### 3. Start Frontend (Next.js)
```powershell
cd frontend
npm install
npm run dev
```

### 4. Application URLs
- **Frontend Dashboard**: `http://localhost:3000`
- **Backend API**: `http://localhost:8000`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`
- **ReDoc API Reference**: `http://localhost:8000/redoc`

### 5. Offline Demo Mode & Optional Local Ollama
- **Offline Demo Mode** is active out of the box (`DEMO_MODE=true`). You do **not** need Ollama, n8n, or any external API key to run every feature.
- To enable local AI inference, install [Ollama](https://ollama.com) and pull the default lightweight model:
  ```bash
  ollama pull qwen2.5:3b
  ```

### 6. Docker Compose (Optional)
```bash
docker compose up --build
# With optional self-hosted n8n:
docker compose --profile automation up --build
```

---

## Folder Structure
```text
e:\Superkalam\
├── backend/
│   ├── alembic/                 # SQLAlchemy migrations
│   ├── app/
│   │   ├── api/                 # FastAPI route handlers
│   │   ├── core/                # Config, DB engine, rate limiting, prompt security
│   │   ├── data/                # 35 UPSC sample questions & seed definitions
│   │   ├── models/              # 17 SQLAlchemy ORM models
│   │   ├── repositories/        # Data access repositories
│   │   ├── schemas/             # Pydantic request/response contracts
│   │   └── services/            # Analytics, AI, A/B, Assessment, Study Plan, Copilot, Research, Reports
│   ├── scripts/seed.py          # Repeatable deterministic 95-day dataset seeder
│   ├── tests/                   # Pytest backend suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── e2e/                     # Playwright desktop & mobile verification tests
│   ├── src/app/                 # 16 App Router pages + /experiments/[id]
│   ├── src/components/          # AppShell, Providers, MarkdownViewer, UI primitives
│   ├── src/lib/                 # API client & formatters
│   ├── src/__tests__/           # Vitest unit/component tests
│   └── Dockerfile
├── data/                        # Exported JSON/CSV synthetic seed snapshots
├── docs/                        # Architecture, Schema, Teardown, Playbooks, Case Study, Pitch
├── n8n/                         # 5 importable n8n workflow JSON blueprints
├── scripts/seed.py              # Convenience root seed entrypoint
├── screenshots/                 # Browser verification screenshots (desktop & mobile)
├── .github/workflows/ci.yml     # GitHub Actions CI pipeline
├── docker-compose.yml
├── .env.example
└── TASKS.md
```

---

## Automated Testing Commands
```powershell
# Backend Pytest
cd backend; .\.venv\Scripts\python.exe -m pytest -v

# Frontend Typecheck, Lint, Unit Tests & Production Build
cd frontend; npm run typecheck; npm run lint; npm run test; npm run build

# End-to-End Browser Tests (requires backend + frontend running)
cd frontend; npx playwright test
```

See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for actual test execution results.

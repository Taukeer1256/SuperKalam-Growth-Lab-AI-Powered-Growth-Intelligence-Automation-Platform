# Testing & Verification Report — SuperKalam Growth Lab

All test suites below were executed directly against the final source code (`e:\Superkalam`), with **zero mocked test assertions relaxing functionality** and **zero skipped tests**.

## 1. Backend API & Domain Logic Suite (`pytest`)
- **Command**: `cd backend && .\.venv\Scripts\python.exe -m pytest -v`
- **Result**: **9 passed, 0 failed** in `13.61s`
- **Coverage Verified**:
  1. `test_health_endpoint` — verifies DB connection and `demo_mode: true`.
  2. `test_overview_metrics_calculated_and_synthetic` — validates all 16 executive KPIs, synthetic labeling, and verifies `signup_conversion_rate == signups / visitors * 100`.
  3. `test_acquisition_funnel_retention_cohorts_revenue` — tests 7 channels, 5 AARRR funnel stages, bottleneck detection, funnel simulator (`is_projection: true`), cohort matrix, and unit economics.
  4. `test_experiments_seeded_proposed_and_crud_ice_scoring` — asserts 15 seeded experiments start with status `Proposed`, validates `ICE = Impact × Confidence × Ease`, and tests `POST`, `PUT`, `DELETE`, and `404` after delete.
  5. `test_ab_testing_statistical_calculations_and_edge_cases` — verifies two-proportion Z-test significance, Fisher's exact small-sample warning, and `422` validation when `conversions > visitors`.
  6. `test_assessment_start_score_and_event_tracking` — tests balanced 14-question sampling across 7 UPSC subjects, scoring, disclaimer enforcement, and event tracking (`POST /api/events`).
  7. `test_content_generation_fallback_and_study_plan` — checks `/api/ai/status`, content draft creation with `pending_review` gate and demo fallback labeling, and 7-day study plan generation.
  8. `test_copilot_competitors_reports_and_automations` — tests metric-grounded Growth Copilot, 6 competitor records, Markdown report generation/export, 5 n8n workflow blueprints, and `blocked_no_consent` guardrail.
  9. `test_read_only_mode_blocks_admin_writes_allows_calculators` — verifies `READ_ONLY_MODE=true` blocks admin database mutations (`403`) while allowing stateless calculators (`200`).

## 2. Frontend Static Analysis, Unit Tests & Production Build
- **TypeScript (`npm run typecheck`)**: Passed (`tsc --noEmit`, 0 errors).
- **ESLint (`npm run lint`)**: Passed (`✔ No ESLint warnings or errors`).
- **Vitest (`npm run test`)**: **4 passed, 0 failed** in `src/__tests__/app.test.tsx`:
  - All 16 required sidebar navigation routes registered (`NAV_ITEMS`).
  - `AppShell` renders visible `DEMO MODE · SYNTHETIC DATA` badge and functional dark/light theme toggle.
  - `MarkdownViewer` safely renders Markdown headings, bold/italic/code spans, and tables without raw HTML injection.
  - INR and percentage formatters behave deterministically.
- **Production Build (`npm run build`)**: Passed cleanly across all **19 App Router routes** (including dynamic `/experiments/[id]`).

## 3. End-to-End Browser Verification (`npx playwright test --workers=1`)
- **Environment**: FastAPI + Uvicorn (`127.0.0.1:8000`) + Next.js production server (`127.0.0.1:3000`) seeded cleanly (`50,529` events, `5,688` sessions, `665` daily metrics, `35` UPSC questions, `15` proposed experiments, `6` competitors).
- **Result**: **2 passed, 0 failed** (`42.4s`):
  1. `desktop-chromium` (`1440×900`): Full walkthrough across all 16 routes, period filter toggle, AARRR simulator projection, Content Studio generation, full 14-question UPSC Readiness Assessment submission -> 7-Day Study Plan generation, Kanban view on Growth Experiments, A/B Testing Lab, Growth Copilot chat, Competitor Intelligence, 20-section Growth Strategy Teardown, Automations, Reports generation, and Settings.
  2. `mobile-chromium` (`390×844` Pixel 7): Verified mobile header `DEMO MODE` indicator, responsive cards, mobile drawer toggle, and route navigation to `/assessment`.

## 4. Known Warnings / Unresolved Non-Blocking Notes
- Pytest emits 4 Python deprecation warnings (`datetime.utcnow()` in SQLAlchemy event timestamps and Starlette's `TestClient` httpx warning); all tests pass cleanly.
- Local Ollama (`ollama` CLI) is not installed on the test host, so all AI tests verified the `rule_based_demo_fallback` / `template_demo_fallback` execution path; live Ollama inference path is implemented via `httpx` (`POST /api/chat` + `GET /api/tags`) and ready when a local Ollama daemon with `qwen2.5:3b` is running.
- `next@14.2.21` displays an npm audit advisory during `npm install` recommending a newer Next.js 14.2 patch version for production public hosting.

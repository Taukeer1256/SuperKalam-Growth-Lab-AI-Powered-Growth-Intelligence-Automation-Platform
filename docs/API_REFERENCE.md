# API Reference — SuperKalam Growth Lab

Interactive OpenAPI (Swagger) documentation is served automatically at **`http://localhost:8000/docs`** (and ReDoc at `http://localhost:8000/redoc`) whenever the FastAPI backend is running.

## System, Health & Telemetry
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Database connectivity check, environment, and demo mode status. |
| `GET` | `/api/ai/status` | Checks local Ollama reachability (`/api/tags`), installed models, and active mode (`ollama_live` vs `rule_based_demo_fallback`). |
| `POST` | `/api/events` | Logs anonymous demonstration product or assessment funnel events (`is_synthetic=false`). |
| `GET` | `/api/settings` | Returns current non-secret configuration and `application_settings` rows. |
| `PUT` | `/api/settings` | Updates mutable runtime settings (`ollama_model`, `enable_external_research`, etc.). |
| `POST` | `/api/settings/reseed` | Resets and deterministically re-seeds the 95-day synthetic database. |
| `GET` | `/api/automations` | Lists the 5 n8n JSON workflows in `n8n/` and recent `automation_logs`. |
| `POST` | `/api/automations/trigger` | Executes a dry-run simulation or forwards to `N8N_WEBHOOK_URL` (enforcing `consent_verified` check). |

## Growth Analytics & Funnel Simulator
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/analytics/overview?period_days=30` | All 16 executive KPIs with prior-period deltas, daily trends, channel summary, funnel snapshot, and insights. |
| `GET` | `/api/analytics/overview/export?period_days=30` | Downloads calculated KPIs and daily trends as CSV. |
| `GET` | `/api/analytics/acquisition?period_days=30` | Channel visitors, signups, CVR, CAC, engagement, attributed revenue, and computed recommendations. |
| `GET` | `/api/analytics/funnel?period_days=30` | 5-stage AARRR funnel, conversion & drop-off rates, and largest bottleneck detection. |
| `POST` | `/api/analytics/simulate?period_days=30` | Calculates hypothetical user and MRR/ARR projections from adjusted stage rates (`is_projection=true`). |
| `GET` | `/api/analytics/retention?period_days=30` | DAU/WAU/MAU trends, D1/D7/D30 curve, weekly cohort heatmap, engagement buckets, and ethical interventions. |
| `GET` | `/api/analytics/cohorts?period_days=60` | Dedicated weekly cohort retention matrix & decay curve endpoint. |
| `GET` | `/api/analytics/revenue?period_days=30` | MRR, ARR, ARPU, CAC, LTV, LTV:CAC ratio, payback months, and channel unit economics. |

## Growth Experiments & A/B Testing Lab
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/experiments` | List experiments with `funnel_stage`, `status`, `search`, `sort_by`, and `sort_order` filters. |
| `POST` | `/api/experiments` | Create experiment; auto-computes `ice_score = impact * confidence * ease`. |
| `GET` | `/api/experiments/{id}` | Retrieve full experiment detail and associated result logs. |
| `PUT` | `/api/experiments/{id}` | Update experiment fields or status and recalculate ICE score. |
| `DELETE` | `/api/experiments/{id}` | Delete an experiment record. |
| `GET` | `/api/experiments/export/csv` | Export entire experiment backlog ranked by ICE score as CSV. |
| `POST` | `/api/ab-test/calculate` | Two-proportion Z-test, Fisher's exact p-value, confidence interval, uplift, and sample size calculator. |

## AI Content Studio, UPSC Assessment & Study Plans
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/content/generate` | Generate multi-format UPSC content via Ollama or transparent template fallback (`pending_review`). |
| `GET` | `/api/content/history` | List generated content drafts with optional format/status filters. |
| `PUT` | `/api/content/{id}` | Edit draft body/title or mark `approved` / `rejected`. |
| `DELETE` | `/api/content/{id}` | Delete content draft. |
| `GET` | `/api/content/export/csv` | Export content history and schedule as CSV. |
| `POST` | `/api/assessment/start` | Start anonymous UPSC diagnostic sampling balanced questions across 7 subjects. |
| `POST` | `/api/assessment/submit` | Score assessment, compute topic breakdown, strengths, weak areas, and explanations. |
| `GET` | `/api/assessment/funnel` | Live assessment event funnel (`viewed` -> `started` -> `completed` -> `study_plan_requested` -> `cta_clicked`). |
| `GET` | `/api/study-plan` | List saved 7-day and 30-day study plans. |
| `POST` | `/api/study-plan/generate` | Generate personalized study schedule calibrated to hours/day and weak areas. |
| `PUT` | `/api/study-plan/{id}` | Save edits to plan title or daily focus/schedule. |

## Copilot, Competitors & Reports
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/copilot/chat` | Metric-grounded analyst Q&A separating observed synthetic data from proposed hypotheses. |
| `GET` | `/api/copilot/history` | Retrieve persisted chat history by `conversation_key`. |
| `GET` | `/api/competitors` | List all 6 competitor intelligence profiles with source citations. |
| `PUT` | `/api/competitors/{id}` | Update editable research template fields. |
| `POST` | `/api/competitors/{id}/sources` | Append a verified or template research source with URL, date, and limitation. |
| `GET` | `/api/competitors/wikimedia-lookup` | Cached, rate-limited Wikipedia REST summary lookup (only when enabled). |
| `GET` | `/api/reports` | List saved growth reports. |
| `POST` | `/api/reports/generate` | Compile daily, weekly, monthly, or teardown snapshot from current SQLite metrics. |
| `GET` | `/api/reports/{id}/export?format=markdown|csv` | Download report as Markdown or CSV. |

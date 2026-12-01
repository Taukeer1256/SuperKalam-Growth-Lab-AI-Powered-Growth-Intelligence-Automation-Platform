# n8n Self-Hosted Automation Guide

All 5 workflows in `/n8n` are valid, importable n8n JSON blueprints designed for zero-cost self-hosted operation (`docker compose --profile automation up`).

## Workflows Included
1. `workflow_1_content_generation.json` — Topic input -> Authorized reference research -> Local Ollama / Fallback draft -> `pending_review` queue.
2. `workflow_2_daily_current_affairs_quiz.json` — Scheduled 7 AM trigger -> Authorized PIB/manual reference input -> MCQ draft -> Mandatory IF human fact-review gate.
3. `workflow_3_weekly_growth_report.json` — Scheduled Monday 9 AM trigger -> Fetch `/api/analytics/overview?period_days=7` -> Generate & save Markdown report.
4. `workflow_4_opt_in_engagement.json` — Webhook trigger -> Strict `consent_verified == true` IF check -> Generate opt-in study reminder draft.
5. `workflow_5_experiment_monitoring.json` — Daily 6 PM trigger -> Read `/api/experiments` -> Log local threshold check via `/api/automations/trigger`.

## Importing into n8n
1. Open n8n (`http://localhost:5678`).
2. Create a new workflow -> **Import from File** -> select any JSON file in `n8n/`.
3. Configure optional environment variable `GROWTHLAB_API_URL` (default `http://localhost:8000` locally or `http://backend:8000` inside Docker Compose).
4. **Security Rule**: Never hardcode API keys or secrets inside workflow JSON files; use n8n Credentials or environment variables.

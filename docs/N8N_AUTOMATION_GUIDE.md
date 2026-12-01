# n8n Automation Setup & Safety Architecture

See [n8n/README.md](../n8n/README.md) for quick import steps.

## Safety & Governance Principles
- **Optional Runtime Dependency**: The core Next.js + FastAPI platform operates 100% independently when n8n is not running; `/automations` provides a built-in dry-run simulator logged to SQLite `automation_logs`.
- **No Unverified Quiz Publishing**: Workflow 2 enforces `review_status == "pending_review"` so AI-generated UPSC quizzes cannot be published directly to learners without subject-matter review.
- **Consent Gate on Engagement**: Workflow 4 and `POST /api/automations/trigger` block reminder queueing (`status: blocked_no_consent`) whenever `consent_verified` is `false`.
- **Zero Hardcoded Secrets**: All URLs reference `$env.GROWTHLAB_API_URL` with safe local defaults.

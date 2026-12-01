# Database Schema — SuperKalam Growth Lab

Default storage uses **SQLite** (`backend/growthlab.db`) managed via **SQLAlchemy 2.0** and **Alembic** migrations (`backend/alembic/versions/`). Queries avoid SQLite-specific extensions so **PostgreSQL** works cleanly by swapping `DATABASE_URL`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    ACQUISITION_CHANNELS ||--o{ SESSIONS : attributes
    ACQUISITION_CHANNELS ||--o{ DAILY_METRICS : aggregates
    SESSIONS ||--o{ ANALYTICS_EVENTS : emits
    EXPERIMENTS ||--o{ EXPERIMENT_RESULTS : records
    ASSESSMENTS ||--o| ASSESSMENT_RESULTS : produces
    COMPETITOR_RESEARCH ||--o{ RESEARCH_SOURCES : cites

    ACQUISITION_CHANNELS {
        int id PK
        string slug UK
        string name
        string category
        bool is_paid
        bool is_synthetic
    }
    SESSIONS {
        int id PK
        string session_key UK
        string user_pseudo_id
        int channel_id FK
        date cohort_date
        bool signed_up
        bool activated
        bool converted_paid
        bool referral_converted
        bool churned
        float subscription_mrr_inr
    }
    ANALYTICS_EVENTS {
        int id PK
        int session_id FK
        string user_pseudo_id
        string event_name
        string event_category
        datetime occurred_at
        json properties
        bool is_synthetic
    }
    DAILY_METRICS {
        int id PK
        date metric_date
        int channel_id FK
        int visitors
        int signups
        int activated_users
        int dau
        int paid_conversions
        float spend_inr
        float revenue_inr
    }
    EXPERIMENTS {
        int id PK
        string name
        string funnel_stage
        int impact_score
        int confidence_score
        int ease_score
        int ice_score
        string status
        bool is_proposed_only
    }
    QUIZ_QUESTIONS {
        int id PK
        string topic
        string difficulty
        text question_text
        json options
        int correct_index
    }
    ASSESSMENTS {
        int id PK
        string assessment_token UK
        json question_ids
        string status
    }
    STUDY_PLANS {
        int id PK
        string title
        int plan_duration_days
        float daily_hours
        json schedule
        string generation_mode
    }
    GENERATED_CONTENT {
        int id PK
        string content_format
        string title
        text content_body
        string review_status
        string generation_mode
    }
```

## Table Reference (17 SQLAlchemy Models)

| Table | Purpose |
| --- | --- |
| `acquisition_channels` | 7 illustrative channels (`organic_search`, `youtube`, `instagram`, `direct`, `referrals`, `email`, `paid_campaigns`). |
| `sessions` | Simulated visitor & signed-up aspirant sessions, cohort dates, device types, and subscription flags. |
| `analytics_events` | Timestamped product, retention, and assessment funnel events (`50,529+` seeded rows). |
| `daily_metrics` | Daily per-channel synthetic counts, spend, and revenue derived directly from simulated sessions. |
| `experiments` | Growth experiments with hypothesis, KPI, ICE inputs, computed `ice_score`, and `Proposed` default status. |
| `experiment_results` | Optional time-series threshold metrics linked to experiments. |
| `generated_content` | Drafts created in AI Content Studio across 10 formats with human `review_status` and `generation_mode`. |
| `quiz_questions` | 35 original UPSC sample MCQs across 7 subjects with explanations and source notes. |
| `assessments` | Anonymous readiness assessment instances (`assessment_token`, sampled question IDs). |
| `assessment_results` | Scored topic breakdowns, strengths, improvement areas, and question-level rationales. |
| `study_plans` | Personalized 7-day and 30-day editable schedules with breaks, quizzes, and milestones. |
| `competitor_research` | Structured comparison profiles for SuperKalam, Unacademy, Physics Wallah, Testbook, StudyIQ, Vision IAS. |
| `research_sources` | Source URLs, research dates, verification statuses, and limitations per competitor claim. |
| `copilot_conversations` | Persisted user and assistant messages with grounded evidence JSON and suggested actions. |
| `reports` | Generated daily, weekly, and monthly Markdown/JSON snapshots. |
| `automation_logs` | Dry-run, blocked-consent, and webhook execution logs for n8n workflows. |
| `application_settings` | Configurable runtime flags (`demo_mode`, `ollama_model`, `enable_external_research`, `fact_review_required`). |

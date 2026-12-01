# System Architecture — SuperKalam Growth Lab

> **Independent Proof-of-Work Notice**: Built independently to demonstrate growth engineering, AI product thinking, and startup analytics execution for a Growth & Marketing Internship application. All demonstration datasets are synthetic and clearly labeled.

## 1. End-to-End Platform Architecture

```mermaid
flowchart LR
    User["User / Founder / Aspirant Browser"] --> NextJS["Next.js App Router Frontend (Port 3000)\n16 Modules · Tailwind · Recharts · Framer Motion"]

    NextJS -->|"REST JSON over HTTP"| FastAPI["FastAPI Backend (Port 8000)\nPydantic Validation · Rate Limiting · CORS"]

    subgraph Services["Modular Backend Services"]
        AnalyticsSvc["Analytics Service\n(KPIs, Acquisition, AARRR, Cohorts)"]
        ABTestSvc["A/B Testing Service\n(SciPy Z-Test, Fisher Exact, Power)"]
        AssessSvc["Assessment Service\n(35-Q Bank, Scoring, Events)"]
        StudyPlanSvc["Study Plan Service\n(7d / 30d Adaptive Schedules)"]
        AISvc["AI Service\n(Ollama Client + Template Fallback)"]
        ExpSvc["Experiment Service\n(CRUD + ICE Scoring)"]
        CopilotSvc["Copilot Service\n(Metric-Grounded Analyst)"]
        ResearchSvc["Research Service\n(Competitors + Wikimedia Cache)"]
        ReportSvc["Report & Automation Service\n(MD/CSV Exports + n8n Logs)"]
    end

    FastAPI --> Services
    Services --> Repositories["SQLAlchemy Repositories"]
    Repositories --> SQLite[("SQLite (Default)\ngrowthlab.db\n(PostgreSQL Compatible)")]

    AISvc -->|"Optional Local Inference\n(Timeout + Retry + JSON)"| Ollama["Local Ollama API\nlocalhost:11434 (qwen2.5:3b)"]
    AISvc -.->|"Offline Fallback"| Fallback["Deterministic Rule & Template Engine\n(Explicitly Labeled)"]

    ResearchSvc -->|"If ENABLE_EXTERNAL_RESEARCH=true\n(Cached + Rate-Limited + Sanitized)"| Wikimedia["Wikimedia Public API\nen.wikipedia.org"]

    n8n["Optional Self-Hosted n8n (Port 5678)\n5 Importable Workflows"] <-->|"Webhooks & REST"| FastAPI
```

## 2. Privacy, Security & AI Safety Flow

```mermaid
flowchart TD
    ExtInput["User Input / Reference Notes / Wikimedia Snippet"] --> Sanitize["Input & Prompt-Injection Sanitizer\n(Length Bounds + Tag Stripping + Delimiters)"]
    Sanitize --> ModeCheck{"Local Ollama Available\n& Model Installed?"}
    ModeCheck -->|Yes| OllamaCall["Ollama /api/chat (format: json, timeout: 60s)"]
    ModeCheck -->|No| DemoFallback["Transparent Template / Rule-Based Fallback"]
    OllamaCall --> ValidateJSON["Schema & Field Validation"]
    ValidateJSON -->|Valid| ReviewGate["Review Status: pending_review\nFact-Check Disclaimer Attached"]
    ValidateJSON -->|Timeout / Error| DemoFallback
    DemoFallback --> ReviewGate
```

## 3. Public Diagnostic Acquisition Loop (Module 6 → Module 7)

```mermaid
sequenceDiagram
    participant Aspirant as UPSC Aspirant
    participant UI as Assessment Prototype (/assessment)
    participant API as FastAPI + SQLite
    participant Plan as Study Plan Generator (/study-plan)

    Aspirant->>UI: Visits public diagnostic landing page
    UI->>API: POST /api/events (assessment_viewed)
    Aspirant->>UI: Clicks "Start Free Assessment" (Zero PII)
    UI->>API: POST /api/assessment/start
    API-->>UI: 14 balanced MCQs across 7 UPSC subjects
    Aspirant->>UI: Submits answers
    UI->>API: POST /api/assessment/submit
    API-->>UI: Topic breakdown + strengths + weak areas + explanations
    Aspirant->>Plan: Clicks "Generate 7-Day Study Plan"
    UI->>API: POST /api/events (study_plan_requested)
    Plan->>API: POST /api/study-plan/generate (prefilled weak topics)
    API-->>Plan: Editable 7-day schedule with breaks & quizzes
```

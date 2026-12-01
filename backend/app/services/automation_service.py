"""n8n workflow inspection, safe local automation simulation, and optional webhook forwarding."""

import json
from pathlib import Path
from typing import Any, Dict, List

import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import AutomationLog
from app.schemas.reports import AutomationTriggerRequest

N8N_DIR = Path(__file__).resolve().parents[3] / "n8n"

WORKFLOW_METADATA = [
    {
        "filename": "workflow_1_content_generation.json",
        "name": "Content Generation Pipeline",
        "description": "Manual or scheduled trigger -> Topic input -> Reference research -> Local Ollama AI generation -> Format output -> Save draft -> Human review queue.",
        "safety_guardrail": "All generated drafts enter `pending_review`; factual review is required before publication.",
    },
    {
        "filename": "workflow_2_daily_current_affairs_quiz.json",
        "name": "Daily Current Affairs Quiz Pipeline",
        "description": "Authorized PIB/RSS or manual reference input -> Extract facts -> Generate MCQ draft -> Validate JSON structure -> Human review -> Save.",
        "safety_guardrail": "Never auto-publishes unverified current affairs quiz items without human approval.",
    },
    {
        "filename": "workflow_3_weekly_growth_report.json",
        "name": "Weekly Growth Report Pipeline",
        "description": "Scheduled weekly trigger -> Fetch backend metrics -> Calculate period deltas -> Generate insights -> Save Markdown report.",
        "safety_guardrail": "Labels synthetic demo data explicitly; no private credentials hardcoded.",
    },
    {
        "filename": "workflow_4_opt_in_engagement.json",
        "name": "Opt-in Study Reminder Engagement",
        "description": "Consent-verified local demonstration event -> Choose template -> Generate study nudge draft -> Review queue.",
        "safety_guardrail": "Strict `consent_verified == true` IF gate; blocks unsolicited messages.",
    },
    {
        "filename": "workflow_5_experiment_monitoring.json",
        "name": "Growth Experiment Threshold Monitor",
        "description": "Scheduled trigger -> Read experiment & overview metrics -> Compare against thresholds -> Generate local alert -> Log status update.",
        "safety_guardrail": "Flags proposed vs active experiments clearly without altering baseline records unexpectedly.",
    },
]


class AutomationService:
    """Inspects n8n workflow JSONs, triggers safe simulated runs, and logs automation events."""

    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()

    def list_workflows(self) -> List[Dict[str, Any]]:
        workflows = []
        for meta in WORKFLOW_METADATA:
            file_path = N8N_DIR / meta["filename"]
            raw_json = None
            node_count = 0
            if file_path.exists():
                try:
                    raw_json = json.loads(file_path.read_text(encoding="utf-8"))
                    node_count = len(raw_json.get("nodes", []))
                except Exception:
                    raw_json = None
            workflows.append(
                {
                    **meta,
                    "exists": file_path.exists(),
                    "node_count": node_count,
                    "workflow_json": raw_json,
                }
            )
        return workflows

    def list_logs(self, limit: int = 30) -> List[AutomationLog]:
        stmt = select(AutomationLog).order_by(desc(AutomationLog.created_at)).limit(limit)
        return list(self.db.scalars(stmt).all())

    def trigger_workflow(self, req: AutomationTriggerRequest) -> AutomationLog:
        # Enforce consent gate for opt-in engagement workflow
        if "opt-in" in req.workflow_name.lower() or "engagement" in req.workflow_name.lower():
            if not req.consent_verified:
                log = AutomationLog(
                    workflow_name=req.workflow_name,
                    trigger_type=req.trigger_type,
                    status="blocked_no_consent",
                    consent_verified=False,
                    payload_summary=req.payload,
                    output_summary="Blocked by guardrail: opt-in consent is required before queueing engagement reminders.",
                )
                self.db.add(log)
                self.db.commit()
                self.db.refresh(log)
                return log

        webhook_url = self.settings.N8N_WEBHOOK_URL.strip()
        status = "queued_for_review"
        output_msg = (
            f"Simulated local execution for '{req.workflow_name}'. Output queued for human review (demo mode)."
        )

        if webhook_url and webhook_url.startswith(("http://localhost", "http://127.0.0.1", "https://")):
            try:
                with httpx.Client(timeout=4.0) as client:
                    resp = client.post(
                        webhook_url,
                        json={
                            "workflow_name": req.workflow_name,
                            "trigger_type": req.trigger_type,
                            "consent_verified": req.consent_verified,
                            "payload": req.payload,
                        },
                    )
                    if resp.status_code < 400:
                        status = "executed"
                        output_msg = f"Delivered webhook payload to configured n8n endpoint (HTTP {resp.status_code})."
            except Exception as exc:
                status = "simulated"
                output_msg = f"n8n webhook unreachable ({type(exc).__name__}); logged local dry-run simulation instead."

        log = AutomationLog(
            workflow_name=req.workflow_name,
            trigger_type=req.trigger_type,
            status=status,
            consent_verified=req.consent_verified,
            payload_summary=req.payload,
            output_summary=output_msg,
        )
        self.db.add(log)
        self.db.commit()
        self.db.refresh(log)
        return log

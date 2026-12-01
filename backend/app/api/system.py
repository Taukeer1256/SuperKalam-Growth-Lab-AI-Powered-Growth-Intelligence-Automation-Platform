from typing import Any, Dict, List

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import sanitize_text_input
from app.models.models import ApplicationSetting
from app.repositories.analytics_repo import AnalyticsRepository
from app.schemas.analytics import EventCreateRequest, EventResponse
from app.schemas.reports import (
    AIStatusResponse,
    AutomationLogResponse,
    AutomationTriggerRequest,
    SettingUpdateRequest,
)
from app.services.ai_service import AIService
from app.services.automation_service import AutomationService

router = APIRouter(prefix="/api", tags=["System & Automations"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> Dict[str, Any]:
    settings = get_settings()
    db.execute(select(1))
    return {
        "status": "ok",
        "app_name": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "demo_mode": settings.DEMO_MODE,
        "database": "sqlite" if settings.is_sqlite else "postgresql",
    }


@router.get("/ai/status", response_model=AIStatusResponse)
def get_ai_status(db: Session = Depends(get_db)):
    model_setting = db.scalar(select(ApplicationSetting).where(ApplicationSetting.key == "ollama_model"))
    override = model_setting.value if model_setting else None
    return AIService().get_status(model_override=override)


@router.post("/events", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def track_event(req: EventCreateRequest, db: Session = Depends(get_db)):
    repo = AnalyticsRepository(db)
    ev = repo.create_event(
        event_name=sanitize_text_input(req.event_name, 80),
        event_category=sanitize_text_input(req.event_category, 64),
        user_pseudo_id=sanitize_text_input(req.user_pseudo_id, 64),
        channel_slug=sanitize_text_input(req.channel_slug, 64) if req.channel_slug else "direct",
        properties=req.properties,
        is_synthetic=False,
    )
    return EventResponse(
        id=ev.id,
        event_name=ev.event_name,
        event_category=ev.event_category,
        user_pseudo_id=ev.user_pseudo_id,
        occurred_at=ev.occurred_at,
        is_synthetic=ev.is_synthetic,
    )


@router.get("/settings")
def get_settings_list(db: Session = Depends(get_db)) -> Dict[str, Any]:
    settings = get_settings()
    rows = list(db.scalars(select(ApplicationSetting).order_by(ApplicationSetting.key.asc())).all())
    return {
        "app_name": settings.APP_NAME,
        "app_env": settings.APP_ENV,
        "demo_mode": settings.DEMO_MODE,
        "read_only_mode": settings.READ_ONLY_MODE,
        "ai_provider": settings.AI_PROVIDER,
        "ollama_base_url": settings.OLLAMA_BASE_URL,
        "n8n_webhook_configured": bool(settings.N8N_WEBHOOK_URL.strip()),
        "settings": [
            {"key": r.key, "value": r.value, "description": r.description, "updated_at": r.updated_at}
            for r in rows
        ],
    }


@router.put("/settings")
def update_setting(req: SettingUpdateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    key = sanitize_text_input(req.key, 100)
    value = sanitize_text_input(req.value, 1000)
    row = db.scalar(select(ApplicationSetting).where(ApplicationSetting.key == key))
    if row:
        row.value = value
    else:
        row = ApplicationSetting(key=key, value=value, description="User configured setting")
        db.add(row)
    db.commit()
    db.refresh(row)
    return {"key": row.key, "value": row.value, "updated_at": row.updated_at}


@router.post("/settings/reseed")
def reseed_demo_data(db: Session = Depends(get_db)) -> Dict[str, Any]:
    from scripts.seed import seed_database

    summary = seed_database(db, reset=True)
    return {"status": "reseeded", "summary": summary}


@router.get("/automations")
def list_automations(db: Session = Depends(get_db)) -> Dict[str, Any]:
    svc = AutomationService(db)
    return {
        "workflows": svc.list_workflows(),
        "logs": [AutomationLogResponse.model_validate(l) for l in svc.list_logs()],
    }


@router.post("/automations/trigger", response_model=AutomationLogResponse, status_code=status.HTTP_201_CREATED)
def trigger_automation(req: AutomationTriggerRequest, db: Session = Depends(get_db)):
    return AutomationService(db).trigger_workflow(req)

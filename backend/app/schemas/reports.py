from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ReportGenerateRequest(BaseModel):
    report_type: str = Field(default="weekly", pattern="^(daily|weekly|monthly|teardown)$")
    period_days: Optional[int] = Field(default=None, ge=1, le=90)
    title: Optional[str] = Field(default=None, max_length=200)


class ReportResponse(BaseModel):
    id: int
    title: str
    report_type: str
    period_start: date
    period_end: date
    summary: str
    markdown_content: str
    metrics_snapshot: Dict[str, Any]
    recommendations: List[str]
    is_synthetic: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AutomationTriggerRequest(BaseModel):
    workflow_name: str = Field(..., min_length=2, max_length=120)
    trigger_type: str = Field(default="manual", pattern="^(manual|scheduled|webhook)$")
    consent_verified: bool = Field(default=True)
    payload: Dict[str, Any] = Field(default_factory=dict)


class AutomationLogResponse(BaseModel):
    id: int
    workflow_name: str
    trigger_type: str
    status: str
    consent_verified: bool
    payload_summary: Dict[str, Any]
    output_summary: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SettingUpdateRequest(BaseModel):
    key: str = Field(..., min_length=2, max_length=100)
    value: str = Field(..., max_length=1000)


class AIStatusResponse(BaseModel):
    provider: str
    demo_mode: bool
    ollama_base_url: str
    configured_model: str
    ollama_available: bool
    model_installed: bool
    active_mode: str  # ollama_live | rule_based_demo_fallback
    available_models: List[str] = Field(default_factory=list)
    status_message: str

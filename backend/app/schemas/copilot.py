from datetime import datetime
from typing import Any, Dict, List

from pydantic import BaseModel, Field


class CopilotChatRequest(BaseModel):
    message: str = Field(..., min_length=2, max_length=2000)
    conversation_key: str = Field(default="default-growth-session", max_length=64)
    period_days: int = Field(default=30, ge=7, le=90)


class CopilotMessageRecord(BaseModel):
    id: int
    conversation_key: str
    role: str
    message: str
    evidence: Dict[str, Any]
    suggested_actions: List[Dict[str, Any]]
    generation_mode: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CopilotChatResponse(BaseModel):
    conversation_key: str
    reply: str
    observations: List[str]
    hypotheses: List[str]
    evidence: Dict[str, Any]
    suggested_actions: List[Dict[str, Any]]
    generation_mode: str
    history: List[CopilotMessageRecord]

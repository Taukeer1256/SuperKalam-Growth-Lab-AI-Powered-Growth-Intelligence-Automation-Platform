from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class StudyPlanGenerateRequest(BaseModel):
    preparation_level: str = Field(default="Intermediate", max_length=60)
    daily_hours: float = Field(default=6.0, ge=1.0, le=14.0)
    plan_duration_days: Literal[7, 30] = 7
    preferred_subjects: List[str] = Field(default_factory=lambda: ["Indian Polity", "Economy", "Current Affairs"])
    target_exam: str = Field(default="UPSC CSE Prelims + Mains Integrated", max_length=120)
    weak_topics: List[str] = Field(default_factory=lambda: ["Environment", "Economy"])
    assessment_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class StudyPlanUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    schedule: Optional[List[Dict[str, Any]]] = None
    weekly_objectives: Optional[List[str]] = None
    milestones: Optional[List[str]] = None


class StudyPlanResponse(BaseModel):
    id: int
    title: str
    plan_duration_days: int
    preparation_level: str
    daily_hours: float
    target_exam: str
    preferred_subjects: List[str]
    weak_topics: List[str]
    assessment_score: Optional[float]
    weekly_objectives: List[str]
    milestones: List[str]
    schedule: List[Dict[str, Any]]
    generation_mode: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

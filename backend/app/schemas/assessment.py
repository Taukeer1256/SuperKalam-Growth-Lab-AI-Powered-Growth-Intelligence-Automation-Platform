from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class AssessmentStartRequest(BaseModel):
    target_exam: str = Field(default="UPSC CSE Prelims", max_length=80)
    question_count: int = Field(default=14, ge=7, le=35)
    session_key: Optional[str] = Field(default=None, max_length=64)


class AssessmentQuestionPublic(BaseModel):
    id: int
    topic: str
    difficulty: str
    question_text: str
    options: List[str]


class AssessmentStartResponse(BaseModel):
    assessment_token: str
    target_exam: str
    total_questions: int
    questions: List[AssessmentQuestionPublic]
    methodology_note: str
    disclaimer: str


class AssessmentAnswerItem(BaseModel):
    question_id: int
    selected_index: int = Field(..., ge=-1, le=3)


class AssessmentSubmitRequest(BaseModel):
    assessment_token: str
    answers: List[AssessmentAnswerItem]


class TopicScoreBreakdown(BaseModel):
    topic: str
    attempted: int
    correct: int
    total: int
    accuracy_pct: float
    status: str


class AssessmentAnswerDetail(BaseModel):
    question_id: int
    topic: str
    question_text: str
    options: List[str]
    selected_index: int
    correct_index: int
    is_correct: bool
    explanation: str
    source_note: str


class AssessmentResultResponse(BaseModel):
    assessment_token: str
    target_exam: str
    total_questions: int
    correct_count: int
    score_percentage: float
    topic_breakdown: List[TopicScoreBreakdown]
    strengths: List[str]
    improvement_areas: List[str]
    recommendations: List[str]
    answers_detail: List[AssessmentAnswerDetail]
    disclaimer: str
    completed_at: datetime

from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class ExperimentBase(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    objective: str = Field(..., min_length=3, max_length=2000)
    problem_statement: str = Field(..., min_length=3, max_length=2000)
    hypothesis: str = Field(..., min_length=3, max_length=2000)
    funnel_stage: str = Field(..., pattern="^(Acquisition|Activation|Retention|Revenue|Referral)$")
    target_audience: str = Field(..., min_length=2, max_length=200)
    primary_metric: str = Field(..., min_length=2, max_length=150)
    secondary_metrics: List[str] = Field(default_factory=list)
    impact_score: int = Field(..., ge=1, le=10)
    confidence_score: int = Field(..., ge=1, le=10)
    ease_score: int = Field(..., ge=1, le=10)
    estimated_cost: float = Field(default=0.0, ge=0.0, le=10_000_000.0)
    estimated_effort: str = Field(default="1-2 weeks", max_length=120)
    execution_plan: str = Field(default="", max_length=4000)
    success_criteria: str = Field(default="", max_length=2000)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    owner: str = Field(default="Growth Intern", max_length=120)
    status: str = Field(default="Proposed", pattern="^(Proposed|Designing|Running|Analyzed|Archived)$")
    results_summary: str = Field(default="", max_length=4000)
    learnings: str = Field(default="", max_length=4000)
    next_steps: str = Field(default="", max_length=4000)


class ExperimentCreate(ExperimentBase):
    pass


class ExperimentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=200)
    objective: Optional[str] = Field(default=None, min_length=3, max_length=2000)
    problem_statement: Optional[str] = Field(default=None, min_length=3, max_length=2000)
    hypothesis: Optional[str] = Field(default=None, min_length=3, max_length=2000)
    funnel_stage: Optional[str] = Field(default=None, pattern="^(Acquisition|Activation|Retention|Revenue|Referral)$")
    target_audience: Optional[str] = Field(default=None, min_length=2, max_length=200)
    primary_metric: Optional[str] = Field(default=None, min_length=2, max_length=150)
    secondary_metrics: Optional[List[str]] = None
    impact_score: Optional[int] = Field(default=None, ge=1, le=10)
    confidence_score: Optional[int] = Field(default=None, ge=1, le=10)
    ease_score: Optional[int] = Field(default=None, ge=1, le=10)
    estimated_cost: Optional[float] = Field(default=None, ge=0.0, le=10_000_000.0)
    estimated_effort: Optional[str] = Field(default=None, max_length=120)
    execution_plan: Optional[str] = Field(default=None, max_length=4000)
    success_criteria: Optional[str] = Field(default=None, max_length=2000)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    owner: Optional[str] = Field(default=None, max_length=120)
    status: Optional[str] = Field(default=None, pattern="^(Proposed|Designing|Running|Analyzed|Archived)$")
    results_summary: Optional[str] = Field(default=None, max_length=4000)
    learnings: Optional[str] = Field(default=None, max_length=4000)
    next_steps: Optional[str] = Field(default=None, max_length=4000)


class ExperimentResultResponse(BaseModel):
    id: int
    experiment_id: int
    recorded_date: date
    metric_name: str
    baseline_value: float
    observed_value: float
    threshold_target: float
    sample_size: int
    notes: str
    is_synthetic: bool

    model_config = {"from_attributes": True}


class ExperimentResponse(BaseModel):
    id: int
    name: str
    objective: str
    problem_statement: str
    hypothesis: str
    funnel_stage: str
    target_audience: str
    primary_metric: str
    secondary_metrics: List[str]
    impact_score: int
    confidence_score: int
    ease_score: int
    ice_score: int
    estimated_cost: float
    estimated_effort: str
    execution_plan: str
    success_criteria: str
    start_date: Optional[date]
    end_date: Optional[date]
    owner: str
    status: str
    results_summary: str
    learnings: str
    next_steps: str
    is_proposed_only: bool
    created_at: datetime
    updated_at: datetime
    results: List[ExperimentResultResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}

from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class MetricWithDelta(BaseModel):
    value: float
    previous_value: float
    delta_pct: float
    unit: str = "count"
    label: str


class DailyTrendPoint(BaseModel):
    date: str
    visitors: int
    signups: int
    activated_users: int
    dau: int
    paid_conversions: int
    referrals: int
    spend_inr: float
    revenue_inr: float


class ChannelBreakdownItem(BaseModel):
    channel_slug: str
    channel_name: str
    category: str
    is_paid: bool
    visitors: int
    signups: int
    activated_users: int
    paid_conversions: int
    referrals: int
    conversion_rate_pct: float
    activation_rate_pct: float
    spend_inr: float
    cac_inr: float
    revenue_inr: float
    ltv_cac_ratio: float
    avg_engagement_minutes: float
    attribution_note: str = "Illustrative synthetic attribution"


class FunnelStageItem(BaseModel):
    stage: str
    users: int
    stage_conversion_pct: float
    overall_conversion_pct: float
    drop_off_pct: float
    previous_users: int
    delta_pct: float
    proposed_improvements: List[str]


class OverviewResponse(BaseModel):
    is_synthetic_data: bool = True
    data_disclaimer: str
    period_days: int
    start_date: date
    end_date: date
    previous_start_date: date
    previous_end_date: date
    kpis: Dict[str, MetricWithDelta]
    trends: List[DailyTrendPoint]
    channel_breakdown: List[ChannelBreakdownItem]
    funnel_summary: List[FunnelStageItem]
    recent_experiments: List[Dict[str, Any]]
    ai_insights: List[Dict[str, str]]


class AcquisitionResponse(BaseModel):
    is_synthetic_data: bool = True
    data_disclaimer: str
    period_days: int
    start_date: date
    end_date: date
    totals: Dict[str, float]
    channels: List[ChannelBreakdownItem]
    daily_channel_series: List[Dict[str, Any]]
    recommendations: List[Dict[str, str]]


class FunnelResponse(BaseModel):
    is_synthetic_data: bool = True
    data_disclaimer: str
    period_days: int
    start_date: date
    end_date: date
    stages: List[FunnelStageItem]
    largest_bottleneck: Dict[str, Any]


class FunnelSimulateRequest(BaseModel):
    traffic: int = Field(..., ge=100, le=10_000_000)
    signup_rate_pct: float = Field(..., ge=0.1, le=100.0)
    activation_rate_pct: float = Field(..., ge=0.1, le=100.0)
    retention_rate_pct: float = Field(..., ge=0.1, le=100.0)
    paid_conversion_rate_pct: float = Field(..., ge=0.1, le=100.0)
    avg_subscription_value_inr: float = Field(..., ge=50.0, le=100_000.0)
    referral_rate_pct: float = Field(default=6.0, ge=0.0, le=100.0)


class FunnelSimulateResponse(BaseModel):
    is_projection: bool = True
    projection_label: str = "PROJECTION — SYNTHETIC SIMULATION, NOT ACTUAL RESULTS"
    baseline_stages: Dict[str, int]
    projected_stages: Dict[str, int]
    baseline_mrr_inr: float
    projected_mrr_inr: float
    incremental_mrr_inr: float
    incremental_arr_inr: float
    incremental_paid_users: int
    summary: str


class CohortRow(BaseModel):
    cohort_week: str
    cohort_size: int
    retention_by_week: List[Optional[float]]  # Week 0 .. Week 7 percentages


class RetentionResponse(BaseModel):
    is_synthetic_data: bool = True
    data_disclaimer: str
    period_days: int
    d1_retention_pct: float
    d7_retention_pct: float
    d30_retention_pct: float
    churn_rate_pct: float
    dau_latest: int
    wau_latest: int
    mau_latest: int
    dau_mau_stickiness_pct: float
    active_user_trends: List[Dict[str, Any]]
    retention_curve: List[Dict[str, Any]]
    cohort_heatmap: List[CohortRow]
    engagement_distribution: List[Dict[str, Any]]
    session_frequency: List[Dict[str, Any]]
    interventions: List[Dict[str, str]]


class RevenueResponse(BaseModel):
    is_synthetic_data: bool = True
    data_disclaimer: str
    period_days: int
    mrr_inr: float
    arr_inr: float
    arpu_inr: float
    cac_inr: float
    ltv_inr: float
    ltv_cac_ratio: float
    payback_months: float
    free_to_paid_pct: float
    churn_rate_pct: float
    daily_revenue: List[Dict[str, Any]]
    channel_unit_economics: List[Dict[str, Any]]


class EventCreateRequest(BaseModel):
    event_name: str = Field(..., min_length=2, max_length=80)
    event_category: str = Field(default="product", max_length=64)
    user_pseudo_id: str = Field(default="anon-demo-visitor", max_length=64)
    session_key: Optional[str] = Field(default=None, max_length=64)
    channel_slug: Optional[str] = Field(default="direct", max_length=64)
    properties: Dict[str, Any] = Field(default_factory=dict)


class EventResponse(BaseModel):
    id: int
    event_name: str
    event_category: str
    user_pseudo_id: str
    occurred_at: datetime
    is_synthetic: bool
    message: str = "Event logged to local SQLite demonstration telemetry"

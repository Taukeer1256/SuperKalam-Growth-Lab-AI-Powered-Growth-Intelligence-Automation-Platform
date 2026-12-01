from datetime import date, datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AcquisitionChannel(Base):
    __tablename__ = "acquisition_channels"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)  # organic, social, referral, owned, paid
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    sessions: Mapped[List["UserSession"]] = relationship(back_populates="channel")
    daily_metrics: Mapped[List["DailyMetric"]] = relationship(back_populates="channel")


class UserSession(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    user_pseudo_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    channel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("acquisition_channels.id"), nullable=True, index=True)
    cohort_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    utm_source: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    utm_medium: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    utm_campaign: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    device_type: Mapped[str] = mapped_column(String(32), default="mobile", nullable=False)
    signed_up: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    activated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    converted_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    referral_converted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    churned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    subscription_mrr_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    session_duration_sec: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    study_sessions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    channel: Mapped[Optional["AcquisitionChannel"]] = relationship(back_populates="sessions")
    events: Mapped[List["AnalyticsEvent"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[Optional[int]] = mapped_column(ForeignKey("sessions.id"), nullable=True, index=True)
    user_pseudo_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    event_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    event_category: Mapped[str] = mapped_column(String(64), default="product", nullable=False)
    channel_slug: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    properties: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    session: Mapped[Optional["UserSession"]] = relationship(back_populates="events")


class DailyMetric(Base):
    __tablename__ = "daily_metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    metric_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    channel_id: Mapped[int] = mapped_column(ForeignKey("acquisition_channels.id"), nullable=False, index=True)
    visitors: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    signups: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    activated_users: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    dau: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    paid_conversions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    referrals: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    churned_users: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    spend_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    revenue_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    avg_engagement_minutes: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    channel: Mapped["AcquisitionChannel"] = relationship(back_populates="daily_metrics")


class Experiment(Base):
    __tablename__ = "experiments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    objective: Mapped[str] = mapped_column(Text, nullable=False)
    problem_statement: Mapped[str] = mapped_column(Text, nullable=False)
    hypothesis: Mapped[str] = mapped_column(Text, nullable=False)
    funnel_stage: Mapped[str] = mapped_column(String(64), nullable=False, index=True)  # Acquisition, Activation, Retention, Revenue, Referral
    target_audience: Mapped[str] = mapped_column(String(200), nullable=False)
    primary_metric: Mapped[str] = mapped_column(String(150), nullable=False)
    secondary_metrics: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    impact_score: Mapped[int] = mapped_column(Integer, nullable=False)
    confidence_score: Mapped[int] = mapped_column(Integer, nullable=False)
    ease_score: Mapped[int] = mapped_column(Integer, nullable=False)
    ice_score: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    estimated_cost: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_effort: Mapped[str] = mapped_column(String(120), default="1-2 weeks", nullable=False)
    execution_plan: Mapped[str] = mapped_column(Text, default="", nullable=False)
    success_criteria: Mapped[str] = mapped_column(Text, default="", nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    owner: Mapped[str] = mapped_column(String(120), default="Growth Intern", nullable=False)
    status: Mapped[str] = mapped_column(String(64), default="Proposed", nullable=False, index=True)
    results_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    learnings: Mapped[str] = mapped_column(Text, default="", nullable=False)
    next_steps: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_proposed_only: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)

    results: Mapped[List["ExperimentResult"]] = relationship(back_populates="experiment", cascade="all, delete-orphan")


class ExperimentResult(Base):
    __tablename__ = "experiment_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("experiments.id"), nullable=False, index=True)
    recorded_date: Mapped[date] = mapped_column(Date, nullable=False)
    metric_name: Mapped[str] = mapped_column(String(120), nullable=False)
    baseline_value: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    observed_value: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    threshold_target: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    sample_size: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    experiment: Mapped["Experiment"] = relationship(back_populates="results")


class GeneratedContent(Base):
    __tablename__ = "generated_content"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    target_audience: Mapped[str] = mapped_column(String(150), nullable=False)
    content_format: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(40), default="English", nullable=False)
    tone: Mapped[str] = mapped_column(String(60), default="Educational & Encouraging", nullable=False)
    content_length: Mapped[str] = mapped_column(String(40), default="Medium", nullable=False)
    target_keyword: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    cta: Mapped[str] = mapped_column(String(250), default="", nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    content_body: Mapped[str] = mapped_column(Text, nullable=False)
    keywords: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    suggested_channel: Mapped[str] = mapped_column(String(120), nullable=False)
    source_references: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    review_status: Mapped[str] = mapped_column(String(40), default="pending_review", nullable=False, index=True)
    generation_mode: Mapped[str] = mapped_column(String(40), default="template_demo_fallback", nullable=False)
    model_used: Mapped[str] = mapped_column(String(80), default="deterministic-template", nullable=False)
    scheduled_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    difficulty: Mapped[str] = mapped_column(String(32), default="Moderate", nullable=False)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[List[str]] = mapped_column(JSON, nullable=False)
    correct_index: Mapped[int] = mapped_column(Integer, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    source_note: Mapped[str] = mapped_column(String(200), default="Original educational sample item", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    assessment_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    session_key: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    target_exam: Mapped[str] = mapped_column(String(80), default="UPSC CSE Prelims", nullable=False)
    question_ids: Mapped[List[int]] = mapped_column(JSON, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="started", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    result: Mapped[Optional["AssessmentResult"]] = relationship(back_populates="assessment", uselist=False, cascade="all, delete-orphan")


class AssessmentResult(Base):
    __tablename__ = "assessment_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    assessment_id: Mapped[int] = mapped_column(ForeignKey("assessments.id"), unique=True, nullable=False)
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False)
    correct_count: Mapped[int] = mapped_column(Integer, nullable=False)
    score_percentage: Mapped[float] = mapped_column(Float, nullable=False)
    topic_breakdown: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False)
    strengths: Mapped[List[str]] = mapped_column(JSON, nullable=False)
    improvement_areas: Mapped[List[str]] = mapped_column(JSON, nullable=False)
    recommendations: Mapped[List[str]] = mapped_column(JSON, nullable=False)
    answers_detail: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    assessment: Mapped["Assessment"] = relationship(back_populates="result")


class StudyPlan(Base):
    __tablename__ = "study_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    plan_duration_days: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    preparation_level: Mapped[str] = mapped_column(String(60), nullable=False)
    daily_hours: Mapped[float] = mapped_column(Float, nullable=False)
    target_exam: Mapped[str] = mapped_column(String(120), nullable=False)
    preferred_subjects: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    weak_topics: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    assessment_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    weekly_objectives: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    milestones: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    schedule: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    generation_mode: Mapped[str] = mapped_column(String(40), default="template_demo_fallback", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


class CompetitorResearch(Base):
    __tablename__ = "competitor_research"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    target_audience: Mapped[str] = mapped_column(Text, nullable=False)
    product_positioning: Mapped[str] = mapped_column(Text, nullable=False)
    educational_offerings: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    ai_features: Mapped[str] = mapped_column(Text, nullable=False)
    personalization_level: Mapped[str] = mapped_column(Text, nullable=False)
    content_strategy: Mapped[str] = mapped_column(Text, nullable=False)
    acquisition_channels: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    pricing_summary: Mapped[str] = mapped_column(Text, nullable=False)
    differentiation_opportunities: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)

    sources: Mapped[List["ResearchSource"]] = relationship(back_populates="competitor", cascade="all, delete-orphan")


class ResearchSource(Base):
    __tablename__ = "research_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    competitor_id: Mapped[int] = mapped_column(ForeignKey("competitor_research.id"), nullable=False, index=True)
    claim_topic: Mapped[str] = mapped_column(String(150), nullable=False)
    observation: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    research_date: Mapped[date] = mapped_column(Date, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(64), default="template_placeholder", nullable=False)
    confidence_or_limitation: Mapped[str] = mapped_column(Text, nullable=False)

    competitor: Mapped["CompetitorResearch"] = relationship(back_populates="sources")


class CopilotConversation(Base):
    __tablename__ = "copilot_conversations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    conversation_key: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(24), nullable=False)  # user | assistant
    message: Mapped[str] = mapped_column(Text, nullable=False)
    evidence: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    suggested_actions: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    generation_mode: Mapped[str] = mapped_column(String(40), default="grounded_demo_analyst", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    report_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)  # daily, weekly, monthly, teardown
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    markdown_content: Mapped[str] = mapped_column(Text, nullable=False)
    metrics_snapshot: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    recommendations: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class AutomationLog(Base):
    __tablename__ = "automation_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    workflow_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    trigger_type: Mapped[str] = mapped_column(String(64), nullable=False)  # manual, scheduled, webhook
    status: Mapped[str] = mapped_column(String(40), nullable=False)  # queued_for_review, simulated, executed, failed
    consent_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    payload_summary: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    output_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class ApplicationSetting(Base):
    __tablename__ = "application_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


class VoiceGenerationLog(Base):
    """Stores operational telemetry for Sarvam voice operations without storing raw user audio."""

    __tablename__ = "voice_generation_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    feature_area: Mapped[str] = mapped_column(String(64), default="voice_studio", nullable=False, index=True)
    operation_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)  # stt | tts | translate | conversation | feedback
    language_code: Mapped[str] = mapped_column(String(24), default="hi-IN", nullable=False, index=True)
    target_language_code: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    model_used: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    provider_mode: Mapped[str] = mapped_column(String(40), default="sarvam_live", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="succeeded", nullable=False, index=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    input_chars: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    audio_duration_sec: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_cost_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_cached: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    session_id: Mapped[str] = mapped_column(String(64), default="anon-voice-session", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False, index=True)


class VoiceFeedback(Base):
    """Opt-in student voice feedback after explicit consent & user transcript review."""

    __tablename__ = "voice_feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_pseudo_id: Mapped[str] = mapped_column(String(64), default="anon-learner", nullable=False)
    consent_given: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    language_code: Mapped[str] = mapped_column(String(24), default="hi-IN", nullable=False, index=True)
    original_transcript: Mapped[str] = mapped_column(Text, nullable=False)
    english_translation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    edited_by_user: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="Product usability", nullable=False, index=True)
    category_is_ai_estimate: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    ai_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    ai_mode: Mapped[str] = mapped_column(String(40), default="rule_based_demo_fallback", nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False, index=True)


class RegionalCampaign(Base):
    """Proposed regional marketing & voiceover campaign drafts (never auto-sent)."""

    __tablename__ = "regional_campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    language_code: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    region: Mapped[str] = mapped_column(String(120), nullable=False)
    channel: Mapped[str] = mapped_column(String(80), nullable=False)
    target_audience: Mapped[str] = mapped_column(String(180), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(80), nullable=False)
    headline: Mapped[str] = mapped_column(String(260), nullable=False)
    body_copy: Mapped[str] = mapped_column(Text, nullable=False)
    cta: Mapped[str] = mapped_column(String(200), nullable=False)
    voiceover_script: Mapped[str] = mapped_column(Text, default="", nullable=False)
    hypothesis: Mapped[str] = mapped_column(Text, nullable=False)
    primary_kpi: Mapped[str] = mapped_column(String(120), nullable=False)
    measurement_window: Mapped[str] = mapped_column(String(64), default="14 days", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="Proposed", nullable=False)
    generation_mode: Mapped[str] = mapped_column(String(40), default="template_demo_fallback", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False, index=True)


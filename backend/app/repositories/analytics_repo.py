from datetime import date, datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.models import (
    AcquisitionChannel,
    AnalyticsEvent,
    DailyMetric,
    UserSession,
)


class AnalyticsRepository:
    """Data-access layer for analytics metrics, channels, sessions, and events."""

    def __init__(self, db: Session):
        self.db = db

    def get_channels(self) -> List[AcquisitionChannel]:
        return list(
            self.db.scalars(select(AcquisitionChannel).order_by(AcquisitionChannel.id.asc())).all()
        )

    def get_channel_by_slug(self, slug: str) -> Optional[AcquisitionChannel]:
        return self.db.scalar(select(AcquisitionChannel).where(AcquisitionChannel.slug == slug))

    def get_latest_metric_date(self) -> Optional[date]:
        return self.db.scalar(select(func.max(DailyMetric.metric_date)))

    def get_earliest_metric_date(self) -> Optional[date]:
        return self.db.scalar(select(func.min(DailyMetric.metric_date)))

    def get_daily_metrics(self, start_date: date, end_date: date) -> List[DailyMetric]:
        stmt = (
            select(DailyMetric)
            .where(DailyMetric.metric_date >= start_date, DailyMetric.metric_date <= end_date)
            .order_by(DailyMetric.metric_date.asc(), DailyMetric.channel_id.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_sessions_in_range(self, start_date: date, end_date: date) -> List[UserSession]:
        stmt = (
            select(UserSession)
            .where(UserSession.cohort_date >= start_date, UserSession.cohort_date <= end_date)
            .order_by(UserSession.started_at.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_all_sessions(self) -> List[UserSession]:
        return list(self.db.scalars(select(UserSession).order_by(UserSession.started_at.asc())).all())

    def get_session_tuples(self) -> List[tuple]:
        stmt = select(
            UserSession.cohort_date,
            UserSession.signed_up,
            UserSession.converted_paid,
            UserSession.churned,
            UserSession.subscription_mrr_inr,
            UserSession.session_duration_sec,
            UserSession.study_sessions_count,
        )
        return list(self.db.execute(stmt).all())

    def get_events_since(self, since_dt: datetime) -> List[AnalyticsEvent]:
        stmt = (
            select(AnalyticsEvent)
            .where(AnalyticsEvent.occurred_at >= since_dt)
            .order_by(AnalyticsEvent.occurred_at.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_all_events(self) -> List[AnalyticsEvent]:
        return list(self.db.scalars(select(AnalyticsEvent).order_by(AnalyticsEvent.occurred_at.asc())).all())

    def get_event_activity_tuples(self) -> List[tuple]:
        stmt = select(
            AnalyticsEvent.user_pseudo_id,
            AnalyticsEvent.event_name,
            AnalyticsEvent.occurred_at,
        )
        return list(self.db.execute(stmt).all())

    def create_event(
        self,
        event_name: str,
        event_category: str,
        user_pseudo_id: str,
        channel_slug: Optional[str],
        properties: Dict[str, Any],
        session_id: Optional[int] = None,
        is_synthetic: bool = False,
    ) -> AnalyticsEvent:
        event = AnalyticsEvent(
            session_id=session_id,
            user_pseudo_id=user_pseudo_id,
            event_name=event_name,
            event_category=event_category,
            channel_slug=channel_slug,
            occurred_at=datetime.utcnow(),
            properties=properties,
            is_synthetic=is_synthetic,
        )
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

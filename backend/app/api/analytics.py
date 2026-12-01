import csv
import io
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.analytics import (
    AcquisitionResponse,
    FunnelResponse,
    FunnelSimulateRequest,
    FunnelSimulateResponse,
    OverviewResponse,
    RetentionResponse,
    RevenueResponse,
)
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=OverviewResponse)
def get_overview(
    period_days: int = Query(default=30, ge=2, le=95),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).get_overview(period_days=period_days, start_date=start_date, end_date=end_date)


@router.get("/overview/export")
def export_overview_csv(
    period_days: int = Query(default=30, ge=2, le=95),
    db: Session = Depends(get_db),
):
    data = AnalyticsService(db).get_overview(period_days=period_days)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["SuperKalam Growth Lab — Synthetic Demonstration Data Export"])
    writer.writerow(["Period", f"{data.start_date} to {data.end_date}"])
    writer.writerow([])
    writer.writerow(["Metric", "Current Value", "Previous Period", "Delta (%)", "Unit"])
    for _, kpi in data.kpis.items():
        writer.writerow([kpi.label, kpi.value, kpi.previous_value, kpi.delta_pct, kpi.unit])
    writer.writerow([])
    writer.writerow(["Date", "Visitors", "Signups", "Activated", "DAU", "Paid", "Referrals", "Spend INR", "Revenue INR"])
    for t in data.trends:
        writer.writerow([t.date, t.visitors, t.signups, t.activated_users, t.dau, t.paid_conversions, t.referrals, t.spend_inr, t.revenue_inr])
    return PlainTextResponse(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=growthlab-overview-{period_days}d.csv"},
    )


@router.get("/acquisition", response_model=AcquisitionResponse)
def get_acquisition(
    period_days: int = Query(default=30, ge=2, le=95),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).get_acquisition(period_days=period_days, start_date=start_date, end_date=end_date)


@router.get("/funnel", response_model=FunnelResponse)
def get_funnel(
    period_days: int = Query(default=30, ge=2, le=95),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).get_funnel(period_days=period_days, start_date=start_date, end_date=end_date)


@router.get("/retention", response_model=RetentionResponse)
def get_retention(
    period_days: int = Query(default=30, ge=2, le=95),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).get_retention(period_days=period_days)


@router.get("/cohorts")
def get_cohorts(
    period_days: int = Query(default=60, ge=7, le=95),
    db: Session = Depends(get_db),
):
    ret = AnalyticsService(db).get_retention(period_days=period_days)
    return {
        "is_synthetic_data": True,
        "data_disclaimer": ret.data_disclaimer,
        "cohort_heatmap": ret.cohort_heatmap,
        "retention_curve": ret.retention_curve,
    }


@router.get("/revenue", response_model=RevenueResponse)
def get_revenue(
    period_days: int = Query(default=30, ge=2, le=95),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).get_revenue(period_days=period_days)


@router.post("/simulate", response_model=FunnelSimulateResponse)
def simulate_funnel(
    req: FunnelSimulateRequest,
    period_days: int = Query(default=30, ge=2, le=95),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).simulate_funnel(req=req, period_days=period_days)

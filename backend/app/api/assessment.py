from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.assessment import (
    AssessmentResultResponse,
    AssessmentStartRequest,
    AssessmentStartResponse,
    AssessmentSubmitRequest,
)
from app.services.analytics_service import AnalyticsService
from app.services.assessment_service import AssessmentService

router = APIRouter(prefix="/api/assessment", tags=["UPSC Readiness Assessment"])


@router.post("/start", response_model=AssessmentStartResponse)
def start_assessment(req: AssessmentStartRequest, db: Session = Depends(get_db)):
    return AssessmentService(db).start_assessment(req)


@router.post("/submit", response_model=AssessmentResultResponse)
def submit_assessment(req: AssessmentSubmitRequest, db: Session = Depends(get_db)):
    res = AssessmentService(db).submit_assessment(req)
    if not res:
        raise HTTPException(status_code=404, detail="Assessment token not found")
    return res


@router.get("/funnel")
def get_assessment_funnel(db: Session = Depends(get_db)):
    return AnalyticsService(db).get_assessment_funnel_stats()

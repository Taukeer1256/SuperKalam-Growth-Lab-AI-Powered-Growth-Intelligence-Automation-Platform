from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.study_plan import StudyPlanGenerateRequest, StudyPlanResponse, StudyPlanUpdateRequest
from app.services.study_plan_service import StudyPlanService

router = APIRouter(prefix="/api/study-plan", tags=["Study Plan Generator"])


@router.get("", response_model=List[StudyPlanResponse])
def list_study_plans(db: Session = Depends(get_db)):
    return StudyPlanService(db).list_plans()


@router.post("/generate", response_model=StudyPlanResponse, status_code=status.HTTP_201_CREATED)
def generate_study_plan(req: StudyPlanGenerateRequest, db: Session = Depends(get_db)):
    return StudyPlanService(db).generate_plan(req)


@router.put("/{plan_id}", response_model=StudyPlanResponse)
def update_study_plan(plan_id: int, req: StudyPlanUpdateRequest, db: Session = Depends(get_db)):
    plan = StudyPlanService(db).update_plan(plan_id, req)
    if not plan:
        raise HTTPException(status_code=404, detail="Study plan not found")
    return plan

from fastapi import APIRouter

from app.schemas.ab_test import ABTestRequest, ABTestResponse
from app.services.ab_test_service import ABTestService

router = APIRouter(prefix="/api/ab-test", tags=["A/B Testing Lab"])


@router.post("/calculate", response_model=ABTestResponse)
def calculate_ab_test(req: ABTestRequest):
    return ABTestService().evaluate(req)

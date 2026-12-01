from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.research import (
    CompetitorResponse,
    CompetitorUpdateRequest,
    ResearchSourceCreate,
    ResearchSourceSchema,
)
from app.services.research_service import ResearchService

router = APIRouter(prefix="/api/competitors", tags=["Competitor Intelligence"])


@router.get("", response_model=List[CompetitorResponse])
def list_competitors(db: Session = Depends(get_db)):
    return ResearchService(db).list_competitors()


@router.put("/{competitor_id}", response_model=CompetitorResponse)
def update_competitor(
    competitor_id: int,
    req: CompetitorUpdateRequest,
    db: Session = Depends(get_db),
):
    comp = ResearchService(db).update_competitor(competitor_id, req)
    if not comp:
        raise HTTPException(status_code=404, detail="Competitor record not found")
    return comp


@router.post("/{competitor_id}/sources", response_model=ResearchSourceSchema)
def add_research_source(
    competitor_id: int,
    req: ResearchSourceCreate,
    db: Session = Depends(get_db),
):
    src = ResearchService(db).add_source(competitor_id, req)
    if not src:
        raise HTTPException(status_code=404, detail="Competitor record not found")
    return src


@router.get("/wikimedia-lookup")
def wikimedia_lookup(topic: str = Query(..., min_length=2, max_length=120), db: Session = Depends(get_db)):
    return ResearchService(db).fetch_wikimedia_context(topic)

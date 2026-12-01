from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class ResearchSourceSchema(BaseModel):
    id: int
    claim_topic: str
    observation: str
    source_url: str
    research_date: date
    verification_status: str
    confidence_or_limitation: str

    model_config = {"from_attributes": True}


class ResearchSourceCreate(BaseModel):
    claim_topic: str = Field(..., min_length=2, max_length=150)
    observation: str = Field(..., min_length=5, max_length=2000)
    source_url: str = Field(default="", max_length=500)
    research_date: date
    verification_status: str = Field(
        default="template_placeholder",
        pattern="^(verified_public|needs_verification|template_placeholder)$",
    )
    confidence_or_limitation: str = Field(..., min_length=3, max_length=1000)


class CompetitorUpdateRequest(BaseModel):
    target_audience: Optional[str] = None
    product_positioning: Optional[str] = None
    ai_features: Optional[str] = None
    personalization_level: Optional[str] = None
    content_strategy: Optional[str] = None
    pricing_summary: Optional[str] = None
    differentiation_opportunities: Optional[str] = None


class CompetitorResponse(BaseModel):
    id: int
    name: str
    slug: str
    target_audience: str
    product_positioning: str
    educational_offerings: List[str]
    ai_features: str
    personalization_level: str
    content_strategy: str
    acquisition_channels: List[str]
    pricing_summary: str
    differentiation_opportunities: str
    updated_at: datetime
    sources: List[ResearchSourceSchema]

    model_config = {"from_attributes": True}

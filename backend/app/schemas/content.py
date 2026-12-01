from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field

SUPPORTED_CONTENT_FORMATS = [
    "SEO blog draft",
    "Instagram carousel",
    "YouTube video script",
    "Short video script",
    "LinkedIn post",
    "Email newsletter",
    "Study notes",
    "Multiple-choice quiz",
    "Landing page copy",
    "Opt-in notification draft",
]


class ContentGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    target_audience: str = Field(default="UPSC CSE Prelims & Mains Aspirants", max_length=150)
    content_format: str = Field(..., min_length=2, max_length=80)
    language: str = Field(default="English", max_length=40)
    tone: str = Field(default="Clear, Mentor-like & Analytical", max_length=60)
    content_length: str = Field(default="Medium", max_length=40)
    target_keyword: str = Field(default="", max_length=150)
    cta: str = Field(default="Take the free 5-minute UPSC Readiness Assessment to benchmark your prep.", max_length=250)
    reference_material: Optional[str] = Field(default="", max_length=4000)
    fetch_wikimedia: bool = Field(default=False)
    scheduled_date: Optional[date] = None
    save_draft: bool = Field(default=True)


class ContentUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=300)
    content_body: Optional[str] = Field(default=None, min_length=10, max_length=20000)
    cta: Optional[str] = Field(default=None, max_length=250)
    keywords: Optional[List[str]] = None
    review_status: Optional[str] = Field(default=None, pattern="^(pending_review|approved|rejected)$")
    scheduled_date: Optional[date] = None


class ContentResponse(BaseModel):
    id: int
    topic: str
    target_audience: str
    content_format: str
    language: str
    tone: str
    content_length: str
    target_keyword: str
    cta: str
    title: str
    content_body: str
    keywords: List[str]
    suggested_channel: str
    source_references: List[str]
    review_status: str
    generation_mode: str
    model_used: str
    scheduled_date: Optional[date]
    created_at: datetime
    updated_at: datetime
    fact_check_notice: str = (
        "Educational facts and policy references must be reviewed by a subject-matter reviewer before publication."
    )

    model_config = {"from_attributes": True}

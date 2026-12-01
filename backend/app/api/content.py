import csv
import io
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import sanitize_text_input
from app.models.models import ApplicationSetting, GeneratedContent
from app.schemas.content import ContentGenerateRequest, ContentResponse, ContentUpdateRequest
from app.services.ai_service import AIService
from app.services.research_service import ResearchService

router = APIRouter(prefix="/api/content", tags=["AI Content Studio"])


@router.post("/generate", response_model=ContentResponse, status_code=status.HTTP_201_CREATED)
def generate_content(req: ContentGenerateRequest, db: Session = Depends(get_db)):
    wiki_refs = []
    if req.fetch_wikimedia:
        wiki_res = ResearchService(db).fetch_wikimedia_context(req.topic)
        wiki_refs = wiki_res.get("results", [])

    model_setting = db.scalar(select(ApplicationSetting).where(ApplicationSetting.key == "ollama_model"))
    model_override = model_setting.value if model_setting else None

    generated = AIService().generate_content(req, wikimedia_refs=wiki_refs, model_override=model_override)
    item = GeneratedContent(
        topic=sanitize_text_input(req.topic, 200),
        target_audience=sanitize_text_input(req.target_audience, 150),
        content_format=sanitize_text_input(req.content_format, 80),
        language=sanitize_text_input(req.language, 40),
        tone=sanitize_text_input(req.tone, 60),
        content_length=sanitize_text_input(req.content_length, 40),
        target_keyword=sanitize_text_input(req.target_keyword or req.topic, 150),
        cta=sanitize_text_input(req.cta, 250),
        title=generated["title"],
        content_body=generated["content_body"],
        keywords=generated["keywords"],
        suggested_channel=generated["suggested_channel"],
        source_references=generated["source_references"],
        review_status="pending_review",
        generation_mode=generated["generation_mode"],
        model_used=generated["model_used"],
        scheduled_date=req.scheduled_date,
    )
    if req.save_draft:
        db.add(item)
        db.commit()
        db.refresh(item)
    return item


@router.get("/history", response_model=List[ContentResponse])
def list_content_history(
    content_format: Optional[str] = Query(default=None),
    review_status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = select(GeneratedContent).order_by(desc(GeneratedContent.created_at))
    if content_format and content_format != "all":
        stmt = stmt.where(GeneratedContent.content_format == content_format)
    if review_status and review_status != "all":
        stmt = stmt.where(GeneratedContent.review_status == review_status)
    return list(db.scalars(stmt).all())


@router.get("/export/csv")
def export_content_csv(db: Session = Depends(get_db)):
    items = list(db.scalars(select(GeneratedContent).order_by(desc(GeneratedContent.created_at))).all())
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Title", "Format", "Topic", "Language", "Channel", "Review Status", "Generation Mode", "Scheduled Date", "CTA"])
    for it in items:
        writer.writerow([
            it.id,
            it.title,
            it.content_format,
            it.topic,
            it.language,
            it.suggested_channel,
            it.review_status,
            it.generation_mode,
            it.scheduled_date.isoformat() if it.scheduled_date else "",
            it.cta,
        ])
    return PlainTextResponse(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=growthlab-content-history.csv"},
    )


@router.put("/{content_id}", response_model=ContentResponse)
def update_content(content_id: int, req: ContentUpdateRequest, db: Session = Depends(get_db)):
    item = db.scalar(select(GeneratedContent).where(GeneratedContent.id == content_id))
    if not item:
        raise HTTPException(status_code=404, detail="Content draft not found")
    updates = req.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if k in ("title", "content_body", "cta") and isinstance(v, str):
            v = sanitize_text_input(v, 20000)
        setattr(item, k, v)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{content_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_content(content_id: int, db: Session = Depends(get_db)):
    item = db.scalar(select(GeneratedContent).where(GeneratedContent.id == content_id))
    if not item:
        raise HTTPException(status_code=404, detail="Content draft not found")
    db.delete(item)
    db.commit()
    return None

from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.copilot import CopilotChatRequest, CopilotChatResponse, CopilotMessageRecord
from app.services.copilot_service import CopilotService

router = APIRouter(prefix="/api/copilot", tags=["AI Growth Copilot"])


@router.post("/chat", response_model=CopilotChatResponse)
def copilot_chat(req: CopilotChatRequest, db: Session = Depends(get_db)):
    return CopilotService(db).chat(req)


@router.get("/history", response_model=List[CopilotMessageRecord])
def copilot_history(
    conversation_key: str = Query(default="default-growth-session"),
    db: Session = Depends(get_db),
):
    return CopilotService(db).get_history(conversation_key)

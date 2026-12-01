"""FastAPI routes for Sarvam AI Voice Intelligence endpoints."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.voice import (
    RegionalCampaignGenerateRequest,
    RegionalCampaignResponse,
    SynthesizeRequest,
    SynthesizeResponse,
    TranscribeResponse,
    TranslateRequest,
    TranslateResponse,
    VoiceConversationRequest,
    VoiceConversationResponse,
    VoiceFeedbackCreateRequest,
    VoiceFeedbackResponse,
    VoiceLanguagesResponse,
    VoiceStatusResponse,
)
from app.services.sarvam_service import SarvamService

router = APIRouter(prefix="/api/voice", tags=["Voice Intelligence"])


@router.get("/status", response_model=VoiceStatusResponse)
def get_voice_status(db: Session = Depends(get_db)) -> VoiceStatusResponse:
    """Return server-side Sarvam readiness, active model identifiers, quota counts, and privacy notice."""
    return SarvamService(db).get_status()


@router.get("/languages", response_model=VoiceLanguagesResponse)
def get_voice_languages(db: Session = Depends(get_db)) -> VoiceLanguagesResponse:
    """Return centralized Sarvam capability matrix, Bulbul speaker catalog, and safety limits."""
    return SarvamService(db).get_languages()


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_audio(
    file: UploadFile = File(...),
    language_code: str = Form("hi-IN"),
    mode: str = Form("transcribe"),
    session_id: Optional[str] = Form(None),
    db: Session = Depends(get_db),
) -> TranscribeResponse:
    """Transcribe uploaded voice audio in-memory via Sarvam saaras:v4 without saving audio files."""
    audio_bytes = await file.read()
    return SarvamService(db).transcribe_audio(
        audio_bytes=audio_bytes,
        filename=file.filename,
        content_type=file.content_type,
        language_code=language_code,
        mode=mode,
        session_id=session_id,
    )


@router.post("/synthesize", response_model=SynthesizeResponse)
def synthesize_speech(
    payload: SynthesizeRequest,
    db: Session = Depends(get_db),
) -> SynthesizeResponse:
    """Convert educational or growth copy into WAV speech via Sarvam bulbul:v3 with chunking."""
    return SarvamService(db).synthesize_speech(payload)


@router.post("/translate", response_model=TranslateResponse)
def translate_text(
    payload: TranslateRequest,
    db: Session = Depends(get_db),
) -> TranslateResponse:
    """Translate text formally (sarvam-translate:v1) or conversationally/code-mixed (mayura:v1)."""
    return SarvamService(db).translate_text(payload)


@router.post("/conversation", response_model=VoiceConversationResponse)
def voice_mentor_turn(
    payload: VoiceConversationRequest,
    db: Session = Depends(get_db),
) -> VoiceConversationResponse:
    """Run one grounded multilingual AI Voice Mentor turn (translate -> grounded answer -> translate -> TTS)."""
    return SarvamService(db).voice_mentor_turn(payload)


@router.get("/feedback", response_model=List[VoiceFeedbackResponse])
def list_voice_feedback(db: Session = Depends(get_db)) -> List[VoiceFeedbackResponse]:
    """List opt-in student voice feedback submissions."""
    return SarvamService(db).list_feedback()


@router.post("/feedback", response_model=VoiceFeedbackResponse)
def submit_voice_feedback(
    payload: VoiceFeedbackCreateRequest,
    db: Session = Depends(get_db),
) -> VoiceFeedbackResponse:
    """Persist consent-verified student feedback transcript and optional English translation."""
    return SarvamService(db).submit_feedback(payload)


@router.delete("/feedback/{feedback_id}")
def delete_voice_feedback(
    feedback_id: int,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Delete a stored opt-in feedback entry immediately on user request."""
    SarvamService(db).delete_feedback(feedback_id)
    return {"deleted": True, "id": feedback_id}


@router.get("/campaigns", response_model=List[RegionalCampaignResponse])
def list_regional_campaigns(db: Session = Depends(get_db)) -> List[RegionalCampaignResponse]:
    """List Proposed regional campaign copy and voiceover script drafts."""
    return SarvamService(db).list_campaigns()


@router.post("/campaigns", response_model=RegionalCampaignResponse)
def generate_regional_campaign(
    payload: RegionalCampaignGenerateRequest,
    db: Session = Depends(get_db),
) -> RegionalCampaignResponse:
    """Generate a Proposed regional campaign draft and script (never auto-dispatched)."""
    return SarvamService(db).generate_regional_campaign(payload)


@router.delete("/campaigns/{campaign_id}")
def delete_regional_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Delete a regional campaign draft."""
    SarvamService(db).delete_campaign(campaign_id)
    return {"deleted": True, "id": campaign_id}


@router.get("/analytics")
def get_voice_analytics(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Return real observed Voice Intelligence telemetry separated from synthetic datasets."""
    return SarvamService(db).get_voice_analytics()

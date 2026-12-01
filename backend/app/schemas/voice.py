from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class LanguageCapabilityItem(BaseModel):
    code: str
    name: str
    native_name: str
    region: str
    priority: bool
    stt_supported: bool
    tts_supported: bool
    translate_supported: bool
    code_mixed_supported: bool
    tts_note: str


class SpeakerOption(BaseModel):
    id: str
    label: str
    style: str


class VoiceLanguagesResponse(BaseModel):
    languages: List[LanguageCapabilityItem]
    speakers: List[SpeakerOption]
    auto_detect_code: str = "unknown"
    stt_modes: List[str]
    translation_models: List[Dict[str, str]]
    limits: Dict[str, Any]


class VoiceStatusResponse(BaseModel):
    voice_enabled: bool
    sarvam_configured: bool
    provider_mode: str  # sarvam_live | demo_unavailable
    stt_model: str
    tts_model: str
    translation_model: str
    chat_model: str
    default_language: str
    max_recording_seconds: int
    max_daily_requests: int
    daily_requests_used: int
    daily_requests_remaining: int
    session_requests_limit: int
    status_message: str
    privacy_notice: str
    probe_verified: Optional[bool] = None


class TranscribeResponse(BaseModel):
    transcript: str
    language_code: str
    language_probability: Optional[float] = None
    mode: str
    model_used: str
    provider_mode: str
    latency_ms: int
    request_id: Optional[str] = None
    warning: Optional[str] = None


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=6000)
    language_code: str = Field(default="hi-IN", min_length=4, max_length=16)
    speaker: str = Field(default="shubh", min_length=2, max_length=40)
    pace: float = Field(default=1.0, ge=0.5, le=2.0)
    speech_sample_rate: int = Field(default=24000)
    model: Optional[str] = Field(default=None)
    cacheable: bool = Field(default=True)
    feature_area: str = Field(default="audio_studio", max_length=48)
    session_id: Optional[str] = Field(default=None, max_length=64)


class SynthesizeResponse(BaseModel):
    audio_base64: Optional[str] = None
    audio_mime_type: str = "audio/wav"
    duration_seconds: float = 0.0
    character_count: int = 0
    chunks_synthesized: int = 0
    language_code: str
    speaker: str
    model_used: str
    provider_mode: str  # sarvam_live | browser_fallback | demo_unavailable
    cached: bool = False
    latency_ms: int = 0
    estimated_cost_inr: float = 0.0
    fallback_notice: Optional[str] = None


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    source_language_code: str = Field(default="auto", min_length=2, max_length=16)
    target_language_code: str = Field(..., min_length=4, max_length=16)
    style: str = Field(default="formal")  # formal -> sarvam-translate:v1 | conversational | code-mixed -> mayura:v1
    output_script: Optional[str] = Field(default=None)  # null | roman | spoken-form | fully-native
    cacheable: bool = Field(default=True)
    session_id: Optional[str] = Field(default=None, max_length=64)


class TranslateResponse(BaseModel):
    original_text: str
    translated_text: str
    source_language_code: str
    target_language_code: str
    model_used: str
    style: str
    provider_mode: str
    cached: bool = False
    latency_ms: int = 0
    estimated_cost_inr: float = 0.0
    fallback_notice: Optional[str] = None


class VoiceConversationRequest(BaseModel):
    transcript: str = Field(..., min_length=2, max_length=2500)
    source_language_code: str = Field(default="hi-IN", min_length=4, max_length=16)
    target_language_code: str = Field(default="hi-IN", min_length=4, max_length=16)
    speaker: str = Field(default="shubh", min_length=2, max_length=40)
    pace: float = Field(default=1.0, ge=0.5, le=2.0)
    include_audio: bool = Field(default=True)
    subject_hint: Optional[str] = Field(default=None, max_length=64)
    session_id: Optional[str] = Field(default=None, max_length=64)


class VoiceConversationResponse(BaseModel):
    confirmed_transcript: str
    response_text_english: str
    response_text_localized: str
    target_language_code: str
    tts_supported_for_target: bool
    audio_base64: Optional[str] = None
    audio_mime_type: str = "audio/wav"
    audio_duration_seconds: float = 0.0
    reasoning_mode: str  # sarvam_live | ollama_live | grounded_demo_fallback
    translation_mode: str
    tts_mode: str
    disclaimer: str
    sources: List[str] = Field(default_factory=list)
    latency_ms: int = 0


class VoiceFeedbackCreateRequest(BaseModel):
    transcript: str = Field(..., min_length=3, max_length=2000)
    language_code: str = Field(default="hi-IN", min_length=4, max_length=16)
    translate_to_english: bool = Field(default=True)
    edited_by_user: bool = Field(default=False)
    consent_given: bool = Field(...)
    user_pseudo_id: str = Field(default="anon-learner", max_length=64)
    session_id: Optional[str] = Field(default=None, max_length=64)


class VoiceFeedbackResponse(BaseModel):
    id: int
    user_pseudo_id: str
    consent_given: bool
    language_code: str
    original_transcript: str
    english_translation: str
    edited_by_user: bool
    category: str
    category_is_ai_estimate: bool
    ai_summary: str
    ai_mode: str
    latency_ms: int
    created_at: datetime


class RegionalCampaignGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=180)
    language_code: str = Field(default="hi-IN", min_length=4, max_length=16)
    region: str = Field(default="Hindi Belt (UP/Bihar/MP/Rajasthan)", max_length=120)
    channel: str = Field(default="Landing Page", max_length=80)
    asset_type: str = Field(default="Localized Landing Headline & CTA", max_length=80)
    target_audience: str = Field(default="Tier-2 & Tier-3 UPSC Prelims Aspirants", max_length=180)
    tone: str = Field(default="Encouraging, clear & aspirational", max_length=80)
    hypothesis: Optional[str] = Field(default=None, max_length=500)
    primary_kpi: str = Field(default="Visitor-to-Signup Conversion Rate (%)", max_length=120)
    measurement_window: str = Field(default="14 days", max_length=64)
    include_voiceover: bool = Field(default=True)


class RegionalCampaignResponse(BaseModel):
    id: int
    title: str
    language_code: str
    region: str
    channel: str
    target_audience: str
    asset_type: str
    headline: str
    body_copy: str
    cta: str
    voiceover_script: str
    hypothesis: str
    primary_kpi: str
    measurement_window: str
    status: str
    generation_mode: str
    created_at: datetime

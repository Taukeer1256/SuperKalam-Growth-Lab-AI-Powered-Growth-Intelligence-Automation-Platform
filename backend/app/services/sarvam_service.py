"""Server-side Sarvam AI integration service for STT, TTS, translation, voice mentor, feedback, and regional campaigns."""

from __future__ import annotations

import base64
import hashlib
import io
import json
import re
import time
import wave
from collections import OrderedDict, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import sanitize_text_input
from app.data.sarvam_languages import (
    ALLOWED_AUDIO_MIME_TYPES,
    BULBUL_V3_SPEAKERS,
    LANGUAGE_MAP,
    SARVAM_LANGUAGES,
    SPEAKER_IDS,
)
from app.models.models import (
    AnalyticsEvent,
    Experiment,
    QuizQuestion,
    RegionalCampaign,
    VoiceFeedback,
    VoiceGenerationLog,
)
from app.repositories.analytics_repo import AnalyticsRepository
from app.schemas.voice import (
    LanguageCapabilityItem,
    RegionalCampaignGenerateRequest,
    RegionalCampaignResponse,
    SpeakerOption,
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
from app.services.ai_service import AIService

SARVAM_BASE_URL = "https://api.sarvam.ai"
ALLOWED_STT_MODES = {"transcribe", "translate", "verbatim", "translit", "codemix"}
ALLOWED_SAMPLE_RATES = {8000, 16000, 22050, 24000, 32000, 44100, 48000}
ALLOWED_AUDIO_EXTENSIONS = {".wav", ".webm", ".mp3", ".ogg", ".opus", ".m4a", ".mp4", ".aac", ".flac"}

_TTS_CACHE: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()
_TRANSLATE_CACHE: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()
_TTS_CACHE_MAX = 48
_TRANSLATE_CACHE_MAX = 64

PRIVACY_NOTICE = (
    "Voice audio is processed transiently in server memory only and forwarded to Sarvam AI solely for explicit voice requests. "
    "No raw student audio files are persisted. Spoken feedback is stored only after explicit user consent and review."
)

MENTOR_DISCLAIMER = (
    "Independent AI voice study assistant grounded on this workspace's sample UPSC concepts and growth datasets. "
    "Not an official SuperKalam mentor or predictive of actual UPSC exam outcomes."
)


class SarvamAPIError(Exception):
    """Structured external Sarvam API error without exposing credentials."""

    def __init__(self, message: str, status_code: int = 502, retryable: bool = False):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.retryable = retryable


def _cache_get(cache: "OrderedDict[str, Dict[str, Any]]", key: str) -> Optional[Dict[str, Any]]:
    value = cache.get(key)
    if value is not None:
        cache.move_to_end(key)
    return value


def _cache_set(cache: "OrderedDict[str, Dict[str, Any]]", key: str, value: Dict[str, Any], max_size: int) -> None:
    cache[key] = value
    cache.move_to_end(key)
    while len(cache) > max_size:
        cache.popitem(last=False)


def _chunk_text(text: str, max_chars: int = 1800) -> List[str]:
    """Split long text along natural sentence boundaries without dropping words."""
    clean = re.sub(r"\s+", " ", (text or "").strip())
    if not clean:
        return []
    if len(clean) <= max_chars:
        return [clean]

    sentences = re.split(r"(?<=[।.!?])\s+|\n+", clean)
    chunks: List[str] = []
    current = ""
    for sentence in sentences:
        part = sentence.strip()
        if not part:
            continue
        if len(part) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            words = part.split(" ")
            word_buf = ""
            for w in words:
                if len(w) > max_chars:
                    if word_buf:
                        chunks.append(word_buf)
                        word_buf = ""
                    for i in range(0, len(w), max_chars):
                        chunks.append(w[i : i + max_chars])
                elif not word_buf:
                    word_buf = w
                elif len(word_buf) + 1 + len(w) <= max_chars:
                    word_buf = f"{word_buf} {w}"
                else:
                    chunks.append(word_buf)
                    word_buf = w
            if word_buf:
                chunks.append(word_buf)
        elif not current:
            current = part
        elif len(current) + 1 + len(part) <= max_chars:
            current = f"{current} {part}"
        else:
            chunks.append(current)
            current = part
    if current:
        chunks.append(current)
    return chunks


def _stitch_wav_bytes(wav_chunks: List[bytes]) -> Tuple[bytes, float]:
    """Concatenate one or more WAV byte payloads in memory and return combined bytes + duration in seconds."""
    if not wav_chunks:
        return b"", 0.0
    if len(wav_chunks) == 1:
        raw = wav_chunks[0]
        try:
            with wave.open(io.BytesIO(raw), "rb") as w:
                duration = round(w.getnframes() / max(w.getframerate(), 1), 2)
                return raw, duration
        except wave.Error:
            return raw, 0.0

    params = None
    frames: List[bytes] = []
    total_frames = 0
    framerate = 22050
    for idx, chunk in enumerate(wav_chunks):
        try:
            with wave.open(io.BytesIO(chunk), "rb") as w:
                chunk_params = (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getcomptype(), w.getcompname())
                if idx == 0:
                    params = chunk_params
                    framerate = w.getframerate()
                elif chunk_params[:3] != params[:3]:
                    continue
                total_frames += w.getnframes()
                frames.append(w.readframes(w.getnframes()))
        except wave.Error:
            if idx == 0:
                return wav_chunks[0], 0.0

    if not params or not frames:
        return wav_chunks[0], 0.0

    out_buf = io.BytesIO()
    with wave.open(out_buf, "wb") as out_wav:
        out_wav.setnchannels(params[0])
        out_wav.setsampwidth(params[1])
        out_wav.setframerate(params[2])
        out_wav.writeframes(b"".join(frames))
    return out_buf.getvalue(), round(total_frames / max(framerate, 1), 2)


def _normalize_session_id(session_id: Optional[str]) -> str:
    raw = (session_id or "anon-voice-session").strip()
    cleaned = re.sub(r"[^A-Za-z0-9_.-]", "", raw)[:64]
    return cleaned or "anon-voice-session"


class SarvamService:
    """Orchestrates Sarvam AI speech, translation, multilingual mentorship, feedback, and analytics."""

    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()
        self.analytics_repo = AnalyticsRepository(db)

    def _today_start_utc(self) -> datetime:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        return now.replace(hour=0, minute=0, second=0, microsecond=0)

    def _daily_live_requests(self) -> int:
        start = self._today_start_utc()
        stmt = (
            select(func.count(VoiceGenerationLog.id))
            .where(
                VoiceGenerationLog.created_at >= start,
                VoiceGenerationLog.provider_mode == "sarvam_live",
                VoiceGenerationLog.is_cached.is_(False),
                VoiceGenerationLog.status == "succeeded",
            )
        )
        return int(self.db.scalar(stmt) or 0)

    def _session_live_requests(self, session_id: str) -> int:
        start = self._today_start_utc()
        stmt = (
            select(func.count(VoiceGenerationLog.id))
            .where(
                VoiceGenerationLog.created_at >= start,
                VoiceGenerationLog.session_id == session_id,
                VoiceGenerationLog.provider_mode == "sarvam_live",
                VoiceGenerationLog.is_cached.is_(False),
                VoiceGenerationLog.status == "succeeded",
            )
        )
        return int(self.db.scalar(stmt) or 0)

    def _enforce_quota(self, session_id: str) -> None:
        daily_used = self._daily_live_requests()
        if daily_used >= self.settings.SARVAM_MAX_DAILY_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail=(
                    f"Daily Sarvam demo request limit ({self.settings.SARVAM_MAX_DAILY_REQUESTS}) reached. "
                    "Use cached playback, browser speech fallback, or increase SARVAM_MAX_DAILY_REQUESTS."
                ),
            )
        if session_id and self._session_live_requests(session_id) >= self.settings.SARVAM_MAX_SESSION_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail=(
                    f"Per-session voice request cap ({self.settings.SARVAM_MAX_SESSION_REQUESTS}) reached "
                    "to prevent accidental credit exhaustion."
                ),
            )

    def _log_operation(
        self,
        *,
        feature_area: str,
        operation_type: str,
        language_code: str,
        target_language_code: Optional[str] = None,
        model_used: str = "",
        provider_mode: str = "sarvam_live",
        status: str = "succeeded",
        latency_ms: int = 0,
        input_chars: int = 0,
        audio_duration_sec: float = 0.0,
        estimated_cost_inr: float = 0.0,
        is_cached: bool = False,
        session_id: str = "anon-voice-session",
    ) -> None:
        log = VoiceGenerationLog(
            feature_area=feature_area[:64],
            operation_type=operation_type[:40],
            language_code=language_code[:24],
            target_language_code=target_language_code[:24] if target_language_code else None,
            model_used=model_used[:64],
            provider_mode=provider_mode[:40],
            status=status[:32],
            latency_ms=max(0, int(latency_ms)),
            input_chars=max(0, int(input_chars)),
            audio_duration_sec=max(0.0, float(audio_duration_sec)),
            estimated_cost_inr=round(max(0.0, float(estimated_cost_inr)), 6),
            is_cached=bool(is_cached),
            session_id=_normalize_session_id(session_id),
        )
        self.db.add(log)
        self.db.commit()

    def _track_voice_event(
        self,
        event_name: str,
        language_code: str,
        properties: Optional[Dict[str, Any]] = None,
        session_id: str = "anon-voice-session",
    ) -> None:
        payload = dict(properties or {})
        payload.setdefault("language_code", language_code)
        try:
            self.analytics_repo.create_event(
                event_name=event_name,
                event_category="voice_intelligence",
                user_pseudo_id=_normalize_session_id(session_id),
                channel_slug="voice-studio",
                properties=payload,
                session_id=None,
                is_synthetic=False,
            )
        except Exception:
            self.db.rollback()

    def _headers(self, is_json: bool = True) -> Dict[str, str]:
        headers = {"api-subscription-key": self.settings.SARVAM_API_KEY}
        if is_json:
            headers["Content-Type"] = "application/json"
        return headers

    def _post_with_retry(
        self,
        path: str,
        *,
        json_payload: Optional[Dict[str, Any]] = None,
        files: Optional[Dict[str, Any]] = None,
        data: Optional[Dict[str, Any]] = None,
        operation: str = "sarvam",
        timeout_seconds: Optional[float] = None,
        max_attempts: int = 2,
    ) -> Dict[str, Any]:
        url = f"{SARVAM_BASE_URL}{path}"
        headers = self._headers(is_json=files is None)
        eff_timeout = float(timeout_seconds or self.settings.SARVAM_TIMEOUT_SECONDS)
        timeout = httpx.Timeout(eff_timeout, connect=8.0)
        attempts = max(1, int(max_attempts))
        last_error: Optional[SarvamAPIError] = None

        for attempt in range(attempts):
            try:
                with httpx.Client(timeout=timeout) as client:
                    if files is not None:
                        # Rewind file-like handles cleanly across retries
                        for file_tuple in files.values():
                            if len(file_tuple) >= 2 and hasattr(file_tuple[1], "seek"):
                                file_tuple[1].seek(0)
                        resp = client.post(url, headers=headers, files=files, data=data)
                    else:
                        resp = client.post(url, headers=headers, json=json_payload)

                if resp.status_code == 200:
                    return resp.json()

                if resp.status_code in {401, 403}:
                    raise SarvamAPIError(
                        "Sarvam API authentication failed. Verify SARVAM_API_KEY on the backend.",
                        status_code=503,
                        retryable=False,
                    )
                if resp.status_code == 429:
                    last_error = SarvamAPIError(
                        "Sarvam API rate limit exceeded. Please wait briefly and try again.",
                        status_code=429,
                        retryable=True,
                    )
                elif resp.status_code in {500, 502, 503, 504}:
                    last_error = SarvamAPIError(
                        f"Sarvam {operation} service temporarily unavailable (HTTP {resp.status_code}).",
                        status_code=503,
                        retryable=True,
                    )
                else:
                    msg = f"Sarvam {operation} rejected request (HTTP {resp.status_code})."
                    try:
                        err_body = resp.json()
                        detail = err_body.get("error", {}).get("message") if isinstance(err_body.get("error"), dict) else err_body.get("detail") or err_body.get("message")
                        if isinstance(detail, str) and detail.strip():
                            msg = f"{msg} {detail.strip()[:180]}"
                    except Exception:
                        pass
                    raise SarvamAPIError(msg, status_code=400 if resp.status_code < 500 else 502, retryable=False)
            except httpx.TimeoutException:
                last_error = SarvamAPIError(
                    f"Sarvam {operation} request timed out after {self.settings.SARVAM_TIMEOUT_SECONDS}s.",
                    status_code=504,
                    retryable=True,
                )
            except httpx.TransportError:
                last_error = SarvamAPIError(
                    f"Could not reach Sarvam {operation} endpoint.",
                    status_code=503,
                    retryable=True,
                )

            if attempt < attempts - 1 and last_error and last_error.retryable:
                time.sleep(0.5)
                continue
            if last_error:
                raise last_error

        raise last_error or SarvamAPIError(f"Sarvam {operation} failed.", status_code=502)

    def get_status(self) -> VoiceStatusResponse:
        daily_used = self._daily_live_requests()
        remaining = max(0, self.settings.SARVAM_MAX_DAILY_REQUESTS - daily_used)
        voice_ready = self.settings.SARVAM_VOICE_ENABLED and self.settings.sarvam_configured
        provider_mode = "sarvam_live" if voice_ready else "demo_unavailable"
        if not self.settings.SARVAM_VOICE_ENABLED:
            msg = "Voice AI features are disabled via SARVAM_VOICE_ENABLED=false."
        elif not self.settings.sarvam_configured:
            msg = (
                "SARVAM_API_KEY is not configured on the backend. Live transcription is disabled, "
                "TTS offers optional browser Web Speech fallback, and text workflows remain available."
            )
        else:
            msg = (
                f"Sarvam AI connected server-side ({self.settings.SARVAM_STT_MODEL}, "
                f"{self.settings.SARVAM_TTS_MODEL}, {self.settings.SARVAM_TRANSLATION_MODEL})."
            )
        return VoiceStatusResponse(
            voice_enabled=self.settings.SARVAM_VOICE_ENABLED,
            sarvam_configured=self.settings.sarvam_configured,
            provider_mode=provider_mode,
            stt_model=self.settings.SARVAM_STT_MODEL,
            tts_model=self.settings.SARVAM_TTS_MODEL,
            translation_model=self.settings.SARVAM_TRANSLATION_MODEL,
            chat_model=self.settings.SARVAM_CHAT_MODEL,
            default_language=self.settings.SARVAM_DEFAULT_LANGUAGE,
            max_recording_seconds=self.settings.SARVAM_MAX_RECORDING_SECONDS,
            max_daily_requests=self.settings.SARVAM_MAX_DAILY_REQUESTS,
            daily_requests_used=daily_used,
            daily_requests_remaining=remaining,
            session_requests_limit=self.settings.SARVAM_MAX_SESSION_REQUESTS,
            status_message=msg,
            privacy_notice=PRIVACY_NOTICE,
        )

    def get_languages(self) -> VoiceLanguagesResponse:
        return VoiceLanguagesResponse(
            languages=[LanguageCapabilityItem(**item) for item in SARVAM_LANGUAGES],
            speakers=[SpeakerOption(**sp) for sp in BULBUL_V3_SPEAKERS],
            auto_detect_code="unknown",
            stt_modes=sorted(ALLOWED_STT_MODES),
            translation_models=[
                {
                    "id": "sarvam-translate:v1",
                    "label": "Formal / Educational (sarvam-translate:v1)",
                    "description": "Supports all 22 scheduled Indian languages + English; ideal for UPSC study notes and formal communication.",
                },
                {
                    "id": "mayura:v1",
                    "label": "Conversational / Code-Mixed (mayura:v1)",
                    "description": "Supports natural spoken phrasing and Hinglish/code-mixed translation across 11 priority languages.",
                },
            ],
            limits={
                "max_recording_seconds": self.settings.SARVAM_MAX_RECORDING_SECONDS,
                "max_upload_bytes": self.settings.SARVAM_UPLOAD_MAX_BYTES,
                "max_tts_chars_per_request": 6000,
                "max_tts_chars_per_chunk": 1800,
                "max_daily_requests": self.settings.SARVAM_MAX_DAILY_REQUESTS,
                "max_session_requests": self.settings.SARVAM_MAX_SESSION_REQUESTS,
            },
        )

    def _validate_audio_upload(
        self,
        audio_bytes: bytes,
        filename: Optional[str],
        content_type: Optional[str],
    ) -> Tuple[str, str, float]:
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
        if len(audio_bytes) > self.settings.SARVAM_UPLOAD_MAX_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"Audio file exceeds {self.settings.SARVAM_UPLOAD_MAX_BYTES // (1024 * 1024)} MB safety cap.",
            )

        base_mime = (content_type or "").split(";")[0].strip().lower()
        safe_name = (filename or "recording.webm").strip() or "recording.webm"
        ext = ""
        if "." in safe_name:
            ext = f".{safe_name.rsplit('.', 1)[-1].lower()}"

        if base_mime and base_mime not in ALLOWED_AUDIO_MIME_TYPES and ext not in ALLOWED_AUDIO_EXTENSIONS:
            raise HTTPException(
                status_code=415,
                detail=f"Unsupported media format '{base_mime or ext}'. Upload WAV, WebM, MP3, OGG, M4A, AAC, or FLAC audio.",
            )
        if not base_mime and ext not in ALLOWED_AUDIO_EXTENSIONS:
            raise HTTPException(
                status_code=415,
                detail="Unsupported audio file extension. Upload WAV, WebM, MP3, OGG, M4A, AAC, or FLAC audio.",
            )

        upload_mime = base_mime if base_mime in ALLOWED_AUDIO_MIME_TYPES else "audio/webm"
        if upload_mime == "video/webm":
            upload_mime = "audio/webm"

        wav_duration = 0.0
        if audio_bytes[:4] == b"RIFF" and audio_bytes[8:12] == b"WAVE":
            try:
                with wave.open(io.BytesIO(audio_bytes), "rb") as wav_file:
                    wav_duration = round(wav_file.getnframes() / max(wav_file.getframerate(), 1), 2)
            except wave.Error:
                raise HTTPException(status_code=400, detail="Malformed WAV audio payload could not be decoded.")
            max_sec = self.settings.SARVAM_MAX_RECORDING_SECONDS + 3
            if wav_duration > max_sec:
                raise HTTPException(
                    status_code=400,
                    detail=f"Recording duration ({wav_duration}s) exceeds the {self.settings.SARVAM_MAX_RECORDING_SECONDS}s cap.",
                )

        return safe_name, upload_mime, wav_duration

    def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        filename: Optional[str],
        content_type: Optional[str],
        language_code: str = "hi-IN",
        mode: str = "transcribe",
        session_id: Optional[str] = None,
    ) -> TranscribeResponse:
        t0 = time.perf_counter()
        sess = _normalize_session_id(session_id)
        normalized_mode = (mode or "transcribe").strip().lower()
        if normalized_mode not in ALLOWED_STT_MODES:
            raise HTTPException(
                status_code=422,
                detail=f"Unsupported STT mode '{mode}'. Choose one of: {', '.join(sorted(ALLOWED_STT_MODES))}.",
            )

        req_lang = (language_code or "unknown").strip()
        if req_lang.lower() in {"auto", "unknown", ""}:
            req_lang = "unknown"
        elif req_lang not in LANGUAGE_MAP or not LANGUAGE_MAP[req_lang]["stt_supported"]:
            raise HTTPException(status_code=422, detail=f"Language '{req_lang}' is not enabled for speech recognition.")

        safe_name, upload_mime, wav_duration = self._validate_audio_upload(audio_bytes, filename, content_type)

        if not self.settings.SARVAM_VOICE_ENABLED or not self.settings.sarvam_configured:
            latency_ms = int((time.perf_counter() - t0) * 1000)
            self._log_operation(
                feature_area="voice_studio",
                operation_type="stt",
                language_code=req_lang,
                model_used=self.settings.SARVAM_STT_MODEL,
                provider_mode="demo_unavailable",
                status="unavailable",
                latency_ms=latency_ms,
                audio_duration_sec=wav_duration,
                session_id=sess,
            )
            return TranscribeResponse(
                transcript="",
                language_code=req_lang,
                language_probability=None,
                mode=normalized_mode,
                model_used=self.settings.SARVAM_STT_MODEL,
                provider_mode="demo_unavailable",
                latency_ms=latency_ms,
                warning="Live speech transcription requires SARVAM_API_KEY on the backend. Please enter text directly instead.",
            )

        self._enforce_quota(sess)

        form_data: Dict[str, str] = {
            "model": self.settings.SARVAM_STT_MODEL,
            "mode": normalized_mode,
        }
        if req_lang != "unknown":
            form_data["language_code"] = req_lang

        try:
            res = self._post_with_retry(
                "/speech-to-text",
                files={"file": (safe_name, io.BytesIO(audio_bytes), upload_mime)},
                data=form_data,
                operation="speech-to-text",
            )
        except SarvamAPIError as exc:
            latency_ms = int((time.perf_counter() - t0) * 1000)
            self._log_operation(
                feature_area="voice_studio",
                operation_type="stt",
                language_code=req_lang,
                model_used=self.settings.SARVAM_STT_MODEL,
                provider_mode="sarvam_live",
                status="failed",
                latency_ms=latency_ms,
                audio_duration_sec=wav_duration,
                session_id=sess,
            )
            raise HTTPException(status_code=exc.status_code, detail=exc.message)

        latency_ms = int((time.perf_counter() - t0) * 1000)
        transcript = sanitize_text_input(str(res.get("transcript", "")), max_length=4000)
        detected_lang = str(res.get("language_code") or req_lang)
        lang_prob = res.get("language_probability")
        request_id = res.get("request_id")

        bill_duration = wav_duration if wav_duration > 0 else 5.0
        est_cost_inr = round((bill_duration / 3600.0) * 30.0, 4)

        self._log_operation(
            feature_area="voice_studio",
            operation_type="stt",
            language_code=detected_lang,
            model_used=self.settings.SARVAM_STT_MODEL,
            provider_mode="sarvam_live",
            status="succeeded",
            latency_ms=latency_ms,
            input_chars=len(transcript),
            audio_duration_sec=wav_duration,
            estimated_cost_inr=est_cost_inr,
            session_id=sess,
        )
        self._track_voice_event(
            "voice_stt_completed",
            detected_lang,
            {"mode": normalized_mode, "latency_ms": latency_ms, "transcript_chars": len(transcript)},
            session_id=sess,
        )

        return TranscribeResponse(
            transcript=transcript,
            language_code=detected_lang,
            language_probability=float(lang_prob) if isinstance(lang_prob, (int, float)) else None,
            mode=normalized_mode,
            model_used=self.settings.SARVAM_STT_MODEL,
            provider_mode="sarvam_live",
            latency_ms=latency_ms,
            request_id=str(request_id) if request_id else None,
            warning=None if transcript else "Sarvam returned an empty transcript. Speak closer to the microphone and retry.",
        )

    def synthesize_speech(self, payload: SynthesizeRequest) -> SynthesizeResponse:
        t0 = time.perf_counter()
        sess = _normalize_session_id(payload.session_id)
        lang_code = payload.language_code.strip()
        lang_meta = LANGUAGE_MAP.get(lang_code)
        if not lang_meta:
            raise HTTPException(status_code=422, detail=f"Unsupported language code '{lang_code}'.")
        if not lang_meta["tts_supported"]:
            raise HTTPException(
                status_code=422,
                detail=f"Text-to-Speech (Bulbul) is unavailable for {lang_meta['name']} ({lang_code}). {lang_meta['tts_note']}",
            )

        speaker = payload.speaker.strip().lower()
        if speaker not in SPEAKER_IDS:
            raise HTTPException(
                status_code=422,
                detail=f"Unsupported speaker '{payload.speaker}'. Select one of: {', '.join(sorted(SPEAKER_IDS))}.",
            )

        sample_rate = payload.speech_sample_rate if payload.speech_sample_rate in ALLOWED_SAMPLE_RATES else 22050
        model_used = (payload.model or self.settings.SARVAM_TTS_MODEL).strip() or self.settings.SARVAM_TTS_MODEL
        clean_text = sanitize_text_input(payload.text, max_length=6000)
        if not clean_text:
            raise HTTPException(status_code=422, detail="Text for speech synthesis cannot be empty.")

        if not self.settings.SARVAM_VOICE_ENABLED or not self.settings.sarvam_configured:
            latency_ms = int((time.perf_counter() - t0) * 1000)
            self._log_operation(
                feature_area=payload.feature_area,
                operation_type="tts",
                language_code=lang_code,
                model_used="browser-web-speech-fallback",
                provider_mode="browser_fallback",
                status="fallback",
                latency_ms=latency_ms,
                input_chars=len(clean_text),
                session_id=sess,
            )
            return SynthesizeResponse(
                audio_base64=None,
                duration_seconds=0.0,
                character_count=len(clean_text),
                chunks_synthesized=0,
                language_code=lang_code,
                speaker=speaker,
                model_used="browser-web-speech-fallback",
                provider_mode="browser_fallback",
                cached=False,
                latency_ms=latency_ms,
                estimated_cost_inr=0.0,
                fallback_notice="Sarvam TTS key is unavailable; client may use browser Web Speech synthesis as fallback.",
            )

        cache_key = hashlib.sha256(
            f"{model_used}|{lang_code}|{speaker}|{payload.pace:.2f}|{sample_rate}|{clean_text}".encode("utf-8")
        ).hexdigest()
        if payload.cacheable:
            hit = _cache_get(_TTS_CACHE, cache_key)
            if hit is not None:
                latency_ms = int((time.perf_counter() - t0) * 1000)
                self._log_operation(
                    feature_area=payload.feature_area,
                    operation_type="tts",
                    language_code=lang_code,
                    model_used=model_used,
                    provider_mode="sarvam_live",
                    status="succeeded",
                    latency_ms=latency_ms,
                    input_chars=len(clean_text),
                    audio_duration_sec=hit["duration_seconds"],
                    estimated_cost_inr=0.0,
                    is_cached=True,
                    session_id=sess,
                )
                return SynthesizeResponse(
                    audio_base64=hit["audio_base64"],
                    audio_mime_type=hit["audio_mime_type"],
                    duration_seconds=hit["duration_seconds"],
                    character_count=len(clean_text),
                    chunks_synthesized=hit["chunks_synthesized"],
                    language_code=lang_code,
                    speaker=speaker,
                    model_used=model_used,
                    provider_mode="sarvam_live",
                    cached=True,
                    latency_ms=latency_ms,
                    estimated_cost_inr=0.0,
                )

        self._enforce_quota(sess)

        chunks = _chunk_text(clean_text, max_chars=1800)[:4]
        wav_parts: List[bytes] = []
        for chunk in chunks:
            try:
                res = self._post_with_retry(
                    "/text-to-speech",
                    json_payload={
                        "text": chunk,
                        "target_language_code": lang_code,
                        "speaker": speaker,
                        "model": model_used,
                        "pace": round(float(payload.pace), 2),
                        "speech_sample_rate": sample_rate,
                        "enable_preprocessing": True,
                    },
                    operation="text-to-speech",
                )
            except SarvamAPIError as exc:
                latency_ms = int((time.perf_counter() - t0) * 1000)
                self._log_operation(
                    feature_area=payload.feature_area,
                    operation_type="tts",
                    language_code=lang_code,
                    model_used=model_used,
                    provider_mode="sarvam_live",
                    status="failed",
                    latency_ms=latency_ms,
                    input_chars=len(clean_text),
                    session_id=sess,
                )
                raise HTTPException(status_code=exc.status_code, detail=exc.message)

            audios = res.get("audios")
            if not isinstance(audios, list) or not audios:
                raise HTTPException(status_code=502, detail="Sarvam TTS returned no audio payload.")
            try:
                wav_parts.append(base64.b64decode(audios[0]))
            except Exception:
                raise HTTPException(status_code=502, detail="Invalid base64 audio received from Sarvam TTS.")

        stitched_bytes, duration_sec = _stitch_wav_bytes(wav_parts)
        audio_b64 = base64.b64encode(stitched_bytes).decode("ascii")
        latency_ms = int((time.perf_counter() - t0) * 1000)
        # Assumption documented in SARVAM_INTEGRATION.md: estimated ₹1.50 per 1,000 synthesized characters
        est_cost_inr = round((len(clean_text) / 1000.0) * 1.5, 4)

        if payload.cacheable:
            _cache_set(
                _TTS_CACHE,
                cache_key,
                {
                    "audio_base64": audio_b64,
                    "audio_mime_type": "audio/wav",
                    "duration_seconds": duration_sec,
                    "chunks_synthesized": len(chunks),
                },
                _TTS_CACHE_MAX,
            )

        self._log_operation(
            feature_area=payload.feature_area,
            operation_type="tts",
            language_code=lang_code,
            model_used=model_used,
            provider_mode="sarvam_live",
            status="succeeded",
            latency_ms=latency_ms,
            input_chars=len(clean_text),
            audio_duration_sec=duration_sec,
            estimated_cost_inr=est_cost_inr,
            is_cached=False,
            session_id=sess,
        )
        self._track_voice_event(
            "voice_tts_generated",
            lang_code,
            {
                "feature_area": payload.feature_area,
                "speaker": speaker,
                "chunks": len(chunks),
                "duration_seconds": duration_sec,
                "latency_ms": latency_ms,
            },
            session_id=sess,
        )

        return SynthesizeResponse(
            audio_base64=audio_b64,
            audio_mime_type="audio/wav",
            duration_seconds=duration_sec,
            character_count=len(clean_text),
            chunks_synthesized=len(chunks),
            language_code=lang_code,
            speaker=speaker,
            model_used=model_used,
            provider_mode="sarvam_live",
            cached=False,
            latency_ms=latency_ms,
            estimated_cost_inr=est_cost_inr,
        )

    def translate_text(self, payload: TranslateRequest, *, feature_area: str = "voice_translator") -> TranslateResponse:
        t0 = time.perf_counter()
        sess = _normalize_session_id(payload.session_id)
        src_lang = payload.source_language_code.strip()
        if src_lang.lower() in {"unknown", "auto"}:
            src_lang = "auto"
        elif src_lang not in LANGUAGE_MAP:
            raise HTTPException(status_code=422, detail=f"Unsupported source language '{src_lang}'.")

        tgt_lang = payload.target_language_code.strip()
        tgt_meta = LANGUAGE_MAP.get(tgt_lang)
        if not tgt_meta or not tgt_meta["translate_supported"]:
            raise HTTPException(status_code=422, detail=f"Unsupported target translation language '{tgt_lang}'.")

        clean_text = sanitize_text_input(payload.text, max_length=5000)
        if not clean_text:
            raise HTTPException(status_code=422, detail="Translation input text cannot be empty.")

        style = (payload.style or "formal").strip().lower()
        can_use_mayura = (
            style in {"conversational", "code-mixed", "colloquial", "modern-colloquial"}
            and tgt_meta.get("code_mixed_supported", False)
            and (src_lang == "auto" or LANGUAGE_MAP.get(src_lang, {}).get("code_mixed_supported", False))
        )
        model_used = "mayura:v1" if can_use_mayura else self.settings.SARVAM_TRANSLATION_MODEL
        fallback_notice: Optional[str] = None
        if style in {"conversational", "code-mixed", "colloquial"} and not can_use_mayura:
            fallback_notice = (
                f"{tgt_meta['name']} uses {self.settings.SARVAM_TRANSLATION_MODEL} (formal script); "
                "conversational/code-mixed mode is available for the 11 priority languages."
            )

        if not self.settings.SARVAM_VOICE_ENABLED or not self.settings.sarvam_configured:
            latency_ms = int((time.perf_counter() - t0) * 1000)
            self._log_operation(
                feature_area=feature_area,
                operation_type="translate",
                language_code=src_lang,
                target_language_code=tgt_lang,
                model_used=model_used,
                provider_mode="demo_unavailable",
                status="unavailable",
                latency_ms=latency_ms,
                input_chars=len(clean_text),
                session_id=sess,
            )
            return TranslateResponse(
                original_text=clean_text,
                translated_text=clean_text,
                source_language_code=src_lang,
                target_language_code=tgt_lang,
                model_used=model_used,
                style=style,
                provider_mode="demo_unavailable",
                cached=False,
                latency_ms=latency_ms,
                estimated_cost_inr=0.0,
                fallback_notice="SARVAM_API_KEY is not configured; returning original text unchanged.",
            )

        if src_lang == tgt_lang and src_lang != "auto" and style == "formal":
            return TranslateResponse(
                original_text=clean_text,
                translated_text=clean_text,
                source_language_code=src_lang,
                target_language_code=tgt_lang,
                model_used="pass-through",
                style=style,
                provider_mode="sarvam_live",
                cached=True,
                latency_ms=0,
                estimated_cost_inr=0.0,
            )

        cache_key = hashlib.sha256(
            f"{model_used}|{src_lang}|{tgt_lang}|{style}|{payload.output_script}|{clean_text}".encode("utf-8")
        ).hexdigest()
        if payload.cacheable:
            hit = _cache_get(_TRANSLATE_CACHE, cache_key)
            if hit is not None:
                latency_ms = int((time.perf_counter() - t0) * 1000)
                return TranslateResponse(
                    original_text=clean_text,
                    translated_text=hit["translated_text"],
                    source_language_code=hit["source_language_code"],
                    target_language_code=tgt_lang,
                    model_used=model_used,
                    style=style,
                    provider_mode="sarvam_live",
                    cached=True,
                    latency_ms=latency_ms,
                    estimated_cost_inr=0.0,
                    fallback_notice=fallback_notice,
                )

        self._enforce_quota(sess)

        chunk_limit = 900 if model_used == "mayura:v1" else 1600
        chunks = _chunk_text(clean_text, max_chars=chunk_limit)[:5]
        translated_parts: List[str] = []
        detected_src = src_lang

        for chunk in chunks:
            body: Dict[str, Any] = {
                "input": chunk,
                "source_language_code": src_lang,
                "target_language_code": tgt_lang,
                "model": model_used,
            }
            if model_used == "mayura:v1":
                if style == "code-mixed":
                    body["mode"] = "code-mixed"
                elif style in {"conversational", "colloquial", "modern-colloquial"}:
                    body["mode"] = "modern-colloquial"
                else:
                    body["mode"] = "formal"
                if payload.output_script in {"roman", "spoken-form", "fully-native"}:
                    body["output_script"] = payload.output_script

            try:
                res = self._post_with_retry("/translate", json_payload=body, operation="translate")
            except SarvamAPIError as exc:
                latency_ms = int((time.perf_counter() - t0) * 1000)
                self._log_operation(
                    feature_area=feature_area,
                    operation_type="translate",
                    language_code=src_lang,
                    target_language_code=tgt_lang,
                    model_used=model_used,
                    provider_mode="sarvam_live",
                    status="failed",
                    latency_ms=latency_ms,
                    input_chars=len(clean_text),
                    session_id=sess,
                )
                raise HTTPException(status_code=exc.status_code, detail=exc.message)

            part_text = str(res.get("translated_text") or "").strip()
            if part_text:
                translated_parts.append(part_text)
            if res.get("source_language_code"):
                detected_src = str(res["source_language_code"])

        translated_full = " ".join(translated_parts).strip() or clean_text
        latency_ms = int((time.perf_counter() - t0) * 1000)
        # Documented rate: ₹20 per 10,000 characters
        est_cost_inr = round((len(clean_text) / 10000.0) * 20.0, 4)

        if payload.cacheable:
            _cache_set(
                _TRANSLATE_CACHE,
                cache_key,
                {"translated_text": translated_full, "source_language_code": detected_src},
                _TRANSLATE_CACHE_MAX,
            )

        self._log_operation(
            feature_area=feature_area,
            operation_type="translate",
            language_code=detected_src,
            target_language_code=tgt_lang,
            model_used=model_used,
            provider_mode="sarvam_live",
            status="succeeded",
            latency_ms=latency_ms,
            input_chars=len(clean_text),
            estimated_cost_inr=est_cost_inr,
            is_cached=False,
            session_id=sess,
        )
        self._track_voice_event(
            "voice_translation_completed",
            tgt_lang,
            {"source_language": detected_src, "model_used": model_used, "chars": len(clean_text)},
            session_id=sess,
        )

        return TranslateResponse(
            original_text=clean_text,
            translated_text=translated_full,
            source_language_code=detected_src,
            target_language_code=tgt_lang,
            model_used=model_used,
            style=style,
            provider_mode="sarvam_live",
            cached=False,
            latency_ms=latency_ms,
            estimated_cost_inr=est_cost_inr,
            fallback_notice=fallback_notice,
        )

    def _gather_mentor_grounding(self) -> Tuple[str, List[str]]:
        topics = list(self.db.scalars(select(QuizQuestion.topic).distinct()).all())
        proposed_exps = list(
            self.db.scalars(
                select(Experiment).order_by(desc(Experiment.ice_score)).limit(4)
            ).all()
        )
        latest_d = self.analytics_repo.get_latest_metric_date()
        kpis: Dict[str, Any] = {}
        if latest_d:
            start_d = latest_d - timedelta(days=29)
            rows = self.analytics_repo.get_daily_metrics(start_d, latest_d)
            visitors = sum(r.visitors for r in rows)
            signups = sum(r.signups for r in rows)
            activated = sum(r.activated_users for r in rows)
            paid = sum(r.paid_conversions for r in rows)
            kpis = {
                "total_visitors": visitors,
                "new_signups": signups,
                "activated_users": activated,
                "activation_rate": round((activated / signups) * 100.0, 2) if signups else 0.0,
                "paid_conversions": paid,
            }
        sources = [
            "Workspace Synthetic Growth & Learning Telemetry (30-day summary)",
            f"UPSC Sample Question Bank ({', '.join(topics[:5]) or 'Polity, Economy, Environment'})",
            "GrowthLab Proposed Experiment Backlog",
        ]
        summary = json.dumps(
            {
                "workspace_kpis": kpis,
                "upsc_topics_available": topics[:7],
                "top_ice_experiments": [
                    {
                        "name": exp.name,
                        "stage": exp.funnel_stage,
                        "ice_score": exp.ice_score,
                        "status": exp.status,
                    }
                    for exp in proposed_exps
                ],
            },
            default=str,
        )
        return summary, sources

    def _deterministic_mentor_answer(self, question_en: str, grounding_summary: str) -> str:
        q = question_en.lower()
        try:
            data = json.loads(grounding_summary)
        except Exception:
            data = {}
        kpis = data.get("workspace_kpis", {})
        exps = data.get("top_ice_experiments", [])
        topics = data.get("upsc_topics_available", [])

        if any(w in q for w in ("growth", "experiment", "retention", "activation", "ice", "funnel", "visitor", "signup")):
            top_exp = exps[0]["name"] if exps else "Hindi voice-assisted onboarding"
            top_ice = exps[0]["ice_score"] if exps else 648
            visitors = kpis.get("total_visitors", "simulated")
            act = kpis.get("activation_rate", "simulated")
            return (
                f"In GrowthLab's synthetic 30-day workspace baseline, total visitors stand at {visitors} with an activation rate of {act}%. "
                f"To lift activation cleanly, prioritize proposed experiment '{top_exp}' (ICE {top_ice}) by shortening Day-1 onboarding and tracking visitor-to-quiz completion."
            )

        topic_focus = "Indian Polity, Economy, and Environment"
        if "polity" in q or "article" in q or "constitution" in q or "fundamental" in q or "sansad" in q:
            topic_focus = "Indian Polity (Fundamental Rights Articles 12-35, Parliamentary procedures, and Constitutional Amendments)"
        elif "economy" in q or "rbi" in q or "inflation" in q or "repo" in q or "budget" in q or "gdp" in q:
            topic_focus = "Indian Economy (RBI monetary policy tools like Repo/CRR, fiscal deficit discipline, and inflation targeting)"
        elif "environment" in q or "climate" in q or "biodiversity" in q or "ecology" in q:
            topic_focus = "Environment & Ecology (Protected Area Network, Ramsar wetlands, and National Biodiversity frameworks)"
        elif "history" in q or "modern" in q or "freedom" in q or "gandhi" in q:
            topic_focus = "Modern Indian History (1905 Swadeshi phase, 1919-1942 mass movements, and Constitutional Acts)"
        elif topics:
            topic_focus = ", ".join(str(t) for t in topics[:3])

        return (
            f"For UPSC preparation on {topic_focus}: first anchor core definitions using NCERT and standard reference notes, "
            "next solve 10 timed Prelims MCQs to catch elimination traps, and conclude with a concise 150-word structured recall summary."
        )

    def voice_mentor_turn(self, payload: VoiceConversationRequest) -> VoiceConversationResponse:
        t0 = time.perf_counter()
        sess = _normalize_session_id(payload.session_id)
        tgt_lang = payload.target_language_code.strip()
        if tgt_lang not in LANGUAGE_MAP:
            raise HTTPException(status_code=422, detail=f"Unsupported target language '{tgt_lang}'.")
        tgt_meta = LANGUAGE_MAP[tgt_lang]
        clean_transcript = sanitize_text_input(payload.transcript, max_length=2500)

        # Translate user's voice transcript to English if needed for grounded reasoning
        english_question = clean_transcript
        translation_mode = "pass-through"
        if payload.source_language_code != "en-IN" and self.settings.SARVAM_VOICE_ENABLED and self.settings.sarvam_configured:
            try:
                tr_in = self.translate_text(
                    TranslateRequest(
                        text=clean_transcript,
                        source_language_code=payload.source_language_code,
                        target_language_code="en-IN",
                        style="conversational",
                        cacheable=False,
                        session_id=sess,
                    ),
                    feature_area="voice_mentor",
                )
                english_question = tr_in.translated_text or clean_transcript
                translation_mode = tr_in.provider_mode
            except HTTPException:
                english_question = clean_transcript
                translation_mode = "fallback_untranslated"

        grounding_summary, sources = self._gather_mentor_grounding()
        answer_en = ""
        reasoning_mode = "grounded_demo_fallback"

        if self.settings.SARVAM_VOICE_ENABLED and self.settings.sarvam_configured:
            try:
                self._enforce_quota(sess)
                system_prompt = (
                    "You are GrowthLab AI Voice Mentor assisting an Indian UPSC aspirant or growth analyst inside an independent portfolio demo. "
                    "Never claim to be official SuperKalam staff or predict real exam ranks. "
                    "Keep answers crisp (3-5 spoken sentences max, plain text without markdown tables or asterisks) so TTS sounds natural. "
                    "If the question asks about platform growth metrics, cite ONLY the exact grounded JSON numbers provided below and label them synthetic demonstration data."
                )
                user_prompt = (
                    f"Subject hint: {payload.subject_hint or 'UPSC CSE & Growth Intelligence'}\n"
                    f"Workspace Grounding JSON: {grounding_summary}\n"
                    f"User question: {english_question}"
                )
                chat_res = self._post_with_retry(
                    "/v1/chat/completions",
                    json_payload={
                        "model": self.settings.SARVAM_CHAT_MODEL,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.4,
                        "max_tokens": 1800,
                    },
                    operation="sarvam-chat",
                    timeout_seconds=25.0,
                    max_attempts=1,
                )
                choices = chat_res.get("choices") or []
                if choices and isinstance(choices[0], dict):
                    answer_en = str(choices[0].get("message", {}).get("content") or "").strip()
                if answer_en:
                    reasoning_mode = "sarvam_live"
            except Exception:
                answer_en = ""

        if not answer_en:
            # Optional local Ollama fallback only when Sarvam chat is not configured, avoiding double latency
            if not (self.settings.SARVAM_VOICE_ENABLED and self.settings.sarvam_configured):
                parsed_ai, ai_mode, _ = AIService().chat_json(
                    "Respond ONLY as valid JSON with key 'answer' containing a crisp 3-sentence spoken mentor response.",
                    f"Grounding: {grounding_summary}\nQuestion: {english_question}",
                )
                if isinstance(parsed_ai, dict) and isinstance(parsed_ai.get("answer"), str) and parsed_ai["answer"].strip():
                    answer_en = parsed_ai["answer"].strip()
                    reasoning_mode = ai_mode
            if not answer_en:
                answer_en = self._deterministic_mentor_answer(english_question, grounding_summary)
                reasoning_mode = "grounded_demo_fallback"

        localized_answer = answer_en
        if tgt_lang != "en-IN":
            tr_out = self.translate_text(
                TranslateRequest(
                    text=answer_en,
                    source_language_code="en-IN",
                    target_language_code=tgt_lang,
                    style="conversational" if tgt_meta.get("code_mixed_supported") else "formal",
                    cacheable=False,
                    session_id=sess,
                ),
                feature_area="voice_mentor",
            )
            localized_answer = tr_out.translated_text or answer_en
            translation_mode = tr_out.provider_mode

        audio_b64: Optional[str] = None
        audio_dur = 0.0
        tts_mode = "disabled"
        tts_ok = bool(tgt_meta["tts_supported"])
        if payload.include_audio and tts_ok:
            tts_res = self.synthesize_speech(
                SynthesizeRequest(
                    text=localized_answer,
                    language_code=tgt_lang,
                    speaker=payload.speaker,
                    pace=payload.pace,
                    cacheable=False,
                    feature_area="voice_mentor",
                    session_id=sess,
                )
            )
            audio_b64 = tts_res.audio_base64
            audio_dur = tts_res.duration_seconds
            tts_mode = tts_res.provider_mode
        elif payload.include_audio and not tts_ok:
            tts_mode = "unsupported_language_text_only"

        latency_ms = int((time.perf_counter() - t0) * 1000)
        self._log_operation(
            feature_area="voice_mentor",
            operation_type="conversation",
            language_code=tgt_lang,
            model_used=self.settings.SARVAM_CHAT_MODEL if reasoning_mode == "sarvam_live" else reasoning_mode,
            provider_mode=reasoning_mode if reasoning_mode == "sarvam_live" else "demo_fallback",
            status="succeeded",
            latency_ms=latency_ms,
            input_chars=len(clean_transcript),
            audio_duration_sec=audio_dur,
            session_id=sess,
        )
        self._track_voice_event(
            "voice_mentor_turn",
            tgt_lang,
            {"reasoning_mode": reasoning_mode, "tts_mode": tts_mode, "latency_ms": latency_ms},
            session_id=sess,
        )

        return VoiceConversationResponse(
            confirmed_transcript=clean_transcript,
            response_text_english=answer_en,
            response_text_localized=localized_answer,
            target_language_code=tgt_lang,
            tts_supported_for_target=tts_ok,
            audio_base64=audio_b64,
            audio_mime_type="audio/wav",
            audio_duration_seconds=audio_dur,
            reasoning_mode=reasoning_mode,
            translation_mode=translation_mode,
            tts_mode=tts_mode,
            disclaimer=MENTOR_DISCLAIMER,
            sources=sources,
            latency_ms=latency_ms,
        )

    def _classify_feedback(self, text_en: str) -> Tuple[str, str, str]:
        lower = text_en.lower()
        if any(w in lower for w in ("hindi", "tamil", "telugu", "language", "english", "translate", "audio", "voice", "understand", "regional")):
            category = "Language & comprehension barrier"
        elif any(w in lower for w in ("price", "cost", "expensive", "fee", "subscription", "paid", "free", "afford")):
            category = "Pricing & affordability"
        elif any(w in lower for w in ("onboard", "signup", "login", "slow", "confus", "button", "ui", "screen", "navigation")):
            category = "Onboarding & UX friction"
        elif any(w in lower for w in ("quiz", "test", "prelims", "mains", "syllabus", "study plan", "notes", "ncert", "mentor")):
            category = "Study content & feature request"
        else:
            category = "General learning experience"

        summary = f"AI theme estimate ({category}): {text_en[:160].strip()}"
        return category, summary, "rule_based_demo_fallback"

    def submit_feedback(self, payload: VoiceFeedbackCreateRequest) -> VoiceFeedbackResponse:
        if not payload.consent_given:
            raise HTTPException(
                status_code=422,
                detail="Explicit consent (consent_given=true) is required before storing spoken or transcribed feedback.",
            )
        t0 = time.perf_counter()
        sess = _normalize_session_id(payload.session_id or payload.user_pseudo_id)
        if payload.language_code not in LANGUAGE_MAP:
            raise HTTPException(status_code=422, detail=f"Unsupported language code '{payload.language_code}'.")

        clean_transcript = sanitize_text_input(payload.transcript, max_length=2000)
        english_translation = clean_transcript
        ai_mode = "rule_based_demo_fallback"
        if payload.translate_to_english and payload.language_code != "en-IN":
            tr = self.translate_text(
                TranslateRequest(
                    text=clean_transcript,
                    source_language_code=payload.language_code,
                    target_language_code="en-IN",
                    style="conversational",
                    cacheable=False,
                    session_id=sess,
                ),
                feature_area="voice_feedback",
            )
            english_translation = tr.translated_text or clean_transcript
            if tr.provider_mode == "sarvam_live":
                ai_mode = "sarvam_live"

        category, summary, rule_mode = self._classify_feedback(english_translation)
        if ai_mode != "sarvam_live":
            ai_mode = rule_mode

        latency_ms = int((time.perf_counter() - t0) * 1000)
        row = VoiceFeedback(
            user_pseudo_id=_normalize_session_id(payload.user_pseudo_id),
            consent_given=True,
            language_code=payload.language_code,
            original_transcript=clean_transcript,
            english_translation=english_translation,
            edited_by_user=bool(payload.edited_by_user),
            category=category,
            category_is_ai_estimate=True,
            ai_summary=summary,
            ai_mode=ai_mode,
            latency_ms=latency_ms,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)

        self._log_operation(
            feature_area="voice_feedback",
            operation_type="feedback",
            language_code=payload.language_code,
            model_used=ai_mode,
            provider_mode="sarvam_live" if ai_mode == "sarvam_live" else "demo_fallback",
            status="succeeded",
            latency_ms=latency_ms,
            input_chars=len(clean_transcript),
            session_id=sess,
        )
        self._track_voice_event(
            "voice_feedback_submitted",
            payload.language_code,
            {"category": category, "edited_by_user": bool(payload.edited_by_user)},
            session_id=sess,
        )

        return VoiceFeedbackResponse(
            id=row.id,
            user_pseudo_id=row.user_pseudo_id,
            consent_given=row.consent_given,
            language_code=row.language_code,
            original_transcript=row.original_transcript,
            english_translation=row.english_translation,
            edited_by_user=row.edited_by_user,
            category=row.category,
            category_is_ai_estimate=row.category_is_ai_estimate,
            ai_summary=row.ai_summary,
            ai_mode=row.ai_mode,
            latency_ms=row.latency_ms,
            created_at=row.created_at,
        )

    def list_feedback(self) -> List[VoiceFeedbackResponse]:
        rows = list(self.db.scalars(select(VoiceFeedback).order_by(desc(VoiceFeedback.created_at))).all())
        return [
            VoiceFeedbackResponse(
                id=r.id,
                user_pseudo_id=r.user_pseudo_id,
                consent_given=r.consent_given,
                language_code=r.language_code,
                original_transcript=r.original_transcript,
                english_translation=r.english_translation,
                edited_by_user=r.edited_by_user,
                category=r.category,
                category_is_ai_estimate=r.category_is_ai_estimate,
                ai_summary=r.ai_summary,
                ai_mode=r.ai_mode,
                latency_ms=r.latency_ms,
                created_at=r.created_at,
            )
            for r in rows
        ]

    def delete_feedback(self, feedback_id: int) -> None:
        row = self.db.get(VoiceFeedback, feedback_id)
        if not row:
            raise HTTPException(status_code=404, detail="Voice feedback entry not found.")
        self.db.delete(row)
        self.db.commit()

    def generate_regional_campaign(self, payload: RegionalCampaignGenerateRequest) -> RegionalCampaignResponse:
        lang_meta = LANGUAGE_MAP.get(payload.language_code)
        if not lang_meta:
            raise HTTPException(status_code=422, detail=f"Unsupported language code '{payload.language_code}'.")

        topic = sanitize_text_input(payload.topic, max_length=180)
        headline_en = f"{topic} — Start Free 5-Min UPSC Check in {lang_meta['name']}"
        body_en = (
            f"Built for {payload.target_audience} across {payload.region}. "
            f"Understand concepts clearly, review daily Prelims topics, and follow a structured 7-day study schedule at your pace."
        )
        cta_en = "Start Free 5-Minute Assessment"
        voiceover_en = (
            f"Namaskar UPSC aspirants! Want to strengthen {topic} without language barriers? "
            f"Try the free 5-minute diagnostic and build your daily revision rhythm today."
        ) if payload.include_voiceover else ""

        generation_mode = "template_demo_fallback"
        if payload.language_code != "en-IN" and self.settings.SARVAM_VOICE_ENABLED and self.settings.sarvam_configured:
            try:
                style = "conversational" if lang_meta.get("code_mixed_supported") else "formal"
                headline_tr = self.translate_text(
                    TranslateRequest(
                        text=headline_en,
                        source_language_code="en-IN",
                        target_language_code=payload.language_code,
                        style=style,
                        cacheable=True,
                    ),
                    feature_area="regional_campaigns",
                )
                body_tr = self.translate_text(
                    TranslateRequest(
                        text=body_en,
                        source_language_code="en-IN",
                        target_language_code=payload.language_code,
                        style=style,
                        cacheable=True,
                    ),
                    feature_area="regional_campaigns",
                )
                cta_tr = self.translate_text(
                    TranslateRequest(
                        text=cta_en,
                        source_language_code="en-IN",
                        target_language_code=payload.language_code,
                        style=style,
                        cacheable=True,
                    ),
                    feature_area="regional_campaigns",
                )
                headline_loc = headline_tr.translated_text
                body_loc = body_tr.translated_text
                cta_loc = cta_tr.translated_text
                voiceover_loc = ""
                if voiceover_en:
                    vo_tr = self.translate_text(
                        TranslateRequest(
                            text=voiceover_en,
                            source_language_code="en-IN",
                            target_language_code=payload.language_code,
                            style=style,
                            cacheable=True,
                        ),
                        feature_area="regional_campaigns",
                    )
                    voiceover_loc = vo_tr.translated_text
                generation_mode = "sarvam_live"
            except HTTPException:
                headline_loc, body_loc, cta_loc, voiceover_loc = headline_en, body_en, cta_en, voiceover_en
        else:
            headline_loc, body_loc, cta_loc, voiceover_loc = headline_en, body_en, cta_en, voiceover_en

        hypothesis = sanitize_text_input(
            payload.hypothesis
            or (
                f"Delivering a {lang_meta['name']} {payload.asset_type.lower()} tailored for {payload.region} will reduce "
                f"first-impression comprehension friction and improve {payload.primary_kpi} during {payload.measurement_window}."
            ),
            max_length=500,
        )

        row = RegionalCampaign(
            title=f"[{lang_meta['name']}] {topic}",
            language_code=payload.language_code,
            region=sanitize_text_input(payload.region, 120),
            channel=sanitize_text_input(payload.channel, 80),
            target_audience=sanitize_text_input(payload.target_audience, 180),
            asset_type=sanitize_text_input(payload.asset_type, 80),
            headline=headline_loc[:260],
            body_copy=body_loc,
            cta=cta_loc[:200],
            voiceover_script=voiceover_loc,
            hypothesis=hypothesis,
            primary_kpi=sanitize_text_input(payload.primary_kpi, 120),
            measurement_window=sanitize_text_input(payload.measurement_window, 64),
            status="Proposed",
            generation_mode=generation_mode,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)

        self._track_voice_event(
            "voice_campaign_drafted",
            payload.language_code,
            {"channel": payload.channel, "generation_mode": generation_mode},
        )

        return RegionalCampaignResponse(
            id=row.id,
            title=row.title,
            language_code=row.language_code,
            region=row.region,
            channel=row.channel,
            target_audience=row.target_audience,
            asset_type=row.asset_type,
            headline=row.headline,
            body_copy=row.body_copy,
            cta=row.cta,
            voiceover_script=row.voiceover_script,
            hypothesis=row.hypothesis,
            primary_kpi=row.primary_kpi,
            measurement_window=row.measurement_window,
            status=row.status,
            generation_mode=row.generation_mode,
            created_at=row.created_at,
        )

    def list_campaigns(self) -> List[RegionalCampaignResponse]:
        rows = list(self.db.scalars(select(RegionalCampaign).order_by(desc(RegionalCampaign.created_at))).all())
        return [
            RegionalCampaignResponse(
                id=r.id,
                title=r.title,
                language_code=r.language_code,
                region=r.region,
                channel=r.channel,
                target_audience=r.target_audience,
                asset_type=r.asset_type,
                headline=r.headline,
                body_copy=r.body_copy,
                cta=r.cta,
                voiceover_script=r.voiceover_script,
                hypothesis=r.hypothesis,
                primary_kpi=r.primary_kpi,
                measurement_window=r.measurement_window,
                status=r.status,
                generation_mode=r.generation_mode,
                created_at=r.created_at,
            )
            for r in rows
        ]

    def delete_campaign(self, campaign_id: int) -> None:
        row = self.db.get(RegionalCampaign, campaign_id)
        if not row:
            raise HTTPException(status_code=404, detail="Regional campaign draft not found.")
        self.db.delete(row)
        self.db.commit()

    def get_voice_analytics(self) -> Dict[str, Any]:
        logs = list(self.db.scalars(select(VoiceGenerationLog).order_by(desc(VoiceGenerationLog.created_at))).all())
        events = list(
            self.db.scalars(
                select(AnalyticsEvent).where(
                    AnalyticsEvent.is_synthetic.is_(False),
                    AnalyticsEvent.event_category == "voice_intelligence",
                )
            ).all()
        )
        feedback_count = int(self.db.scalar(select(func.count(VoiceFeedback.id))) or 0)
        campaign_count = int(self.db.scalar(select(func.count(RegionalCampaign.id))) or 0)

        total_ops = len(logs)
        live_requests = sum(1 for r in logs if r.provider_mode == "sarvam_live" and not r.is_cached and r.status == "succeeded")
        cached_hits = sum(1 for r in logs if r.is_cached)
        fallback_count = sum(1 for r in logs if r.provider_mode in {"browser_fallback", "demo_unavailable", "demo_fallback"})
        failed_count = sum(1 for r in logs if r.status == "failed")
        latencies = [r.latency_ms for r in logs if r.latency_ms > 0]
        avg_latency_ms = round(sum(latencies) / len(latencies), 1) if latencies else 0.0
        total_audio_seconds = round(sum(r.audio_duration_sec for r in logs), 1)
        total_est_cost_inr = round(sum(r.estimated_cost_inr for r in logs), 3)

        by_operation: Dict[str, int] = defaultdict(int)
        by_language: Dict[str, Dict[str, Any]] = {}
        for row in logs:
            by_operation[row.operation_type] += 1
            lang_entry = by_language.setdefault(
                row.language_code,
                {
                    "language_code": row.language_code,
                    "language_name": LANGUAGE_MAP.get(row.language_code, {}).get("name", row.language_code),
                    "requests": 0,
                    "avg_latency_ms": 0.0,
                    "_lat_sum": 0,
                    "_lat_cnt": 0,
                    "audio_seconds": 0.0,
                },
            )
            lang_entry["requests"] += 1
            lang_entry["audio_seconds"] = round(lang_entry["audio_seconds"] + row.audio_duration_sec, 1)
            if row.latency_ms > 0:
                lang_entry["_lat_sum"] += row.latency_ms
                lang_entry["_lat_cnt"] += 1

        language_breakdown = []
        for entry in sorted(by_language.values(), key=lambda x: x["requests"], reverse=True):
            cnt = entry.pop("_lat_cnt")
            lsum = entry.pop("_lat_sum")
            entry["avg_latency_ms"] = round(lsum / cnt, 1) if cnt else 0.0
            entry["share_pct"] = round((entry["requests"] / total_ops) * 100.0, 1) if total_ops else 0.0
            language_breakdown.append(entry)

        event_counts: Dict[str, int] = defaultdict(int)
        for ev in events:
            event_counts[ev.event_name] += 1

        daily_used = self._daily_live_requests()
        return {
            "data_classification": "REAL OBSERVED INTERACTION TELEMETRY",
            "data_disclosure": (
                "Metrics below reflect actual in-app Voice Intelligence tool usage recorded during this workspace's live sessions. "
                "They are strictly separated from the 95-day synthetic Growth Overview baseline dataset."
            ),
            "summary": {
                "total_voice_operations": total_ops,
                "live_sarvam_requests": live_requests,
                "cached_responses": cached_hits,
                "fallback_responses": fallback_count,
                "failed_requests": failed_count,
                "avg_latency_ms": avg_latency_ms,
                "total_audio_seconds": total_audio_seconds,
                "total_estimated_cost_inr": total_est_cost_inr,
                "feedback_entries_count": feedback_count,
                "regional_campaigns_drafted": campaign_count,
                "daily_quota_used": daily_used,
                "daily_quota_limit": self.settings.SARVAM_MAX_DAILY_REQUESTS,
            },
            "operation_breakdown": [
                {"operation": op, "count": cnt}
                for op, cnt in sorted(by_operation.items(), key=lambda x: x[1], reverse=True)
            ],
            "language_breakdown": language_breakdown,
            "voice_event_funnel": {
                "voice_stt_completed": event_counts.get("voice_stt_completed", 0),
                "voice_tts_generated": event_counts.get("voice_tts_generated", 0),
                "voice_audio_played": event_counts.get("voice_audio_played", 0),
                "voice_audio_completed": event_counts.get("voice_audio_completed", 0),
                "voice_translation_completed": event_counts.get("voice_translation_completed", 0),
                "voice_mentor_turn": event_counts.get("voice_mentor_turn", 0),
                "voice_feedback_submitted": event_counts.get("voice_feedback_submitted", 0),
                "voice_campaign_drafted": event_counts.get("voice_campaign_drafted", 0),
            },
            "recent_logs": [
                {
                    "id": r.id,
                    "feature_area": r.feature_area,
                    "operation_type": r.operation_type,
                    "language_code": r.language_code,
                    "target_language_code": r.target_language_code,
                    "model_used": r.model_used,
                    "provider_mode": r.provider_mode,
                    "status": r.status,
                    "latency_ms": r.latency_ms,
                    "audio_duration_sec": r.audio_duration_sec,
                    "estimated_cost_inr": r.estimated_cost_inr,
                    "is_cached": r.is_cached,
                    "created_at": r.created_at,
                }
                for r in logs[:15]
            ],
        }

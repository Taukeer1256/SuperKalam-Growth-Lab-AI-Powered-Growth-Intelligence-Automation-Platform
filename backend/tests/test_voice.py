"""Unit and mocked integration tests for Sarvam AI Voice Intelligence endpoints."""

from __future__ import annotations

import base64
import io
import json
import struct
import wave
from typing import Any, Dict

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.services import sarvam_service


def _make_wav_bytes(duration_sec: float = 0.5, sample_rate: int = 16000) -> bytes:
    """Create a valid mono 16-bit PCM WAV payload in memory."""
    num_frames = int(duration_sec * sample_rate)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack("<" + "h" * num_frames, *([0] * num_frames)))
    return buf.getvalue()


@pytest.fixture()
def voice_client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_voice.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Clear shared module-level caches between tests
    sarvam_service._TTS_CACHE.clear()
    sarvam_service._TRANSLATE_CACHE.clear()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setenv("SARVAM_VOICE_ENABLED", "true")
    monkeypatch.setenv("SARVAM_API_KEY", "")
    get_settings.cache_clear()

    with TestClient(app) as client:
        yield client, monkeypatch

    app.dependency_overrides.clear()
    get_settings.cache_clear()
    engine.dispose()


def test_voice_languages_and_status_without_secret_exposure(voice_client):
    client, monkeypatch = voice_client

    lang_res = client.get("/api/voice/languages")
    assert lang_res.status_code == 200
    lang_data = lang_res.json()
    codes = {item["code"]: item for item in lang_data["languages"]}
    assert "hi-IN" in codes and codes["hi-IN"]["tts_supported"] is True
    assert "od-IN" in codes and codes["od-IN"]["tts_supported"] is True
    assert "mai-IN" in codes and codes["mai-IN"]["tts_supported"] is False
    assert "as-IN" in codes and codes["as-IN"]["tts_supported"] is False
    assert "ur-IN" in codes and codes["ur-IN"]["tts_supported"] is False
    assert lang_data["auto_detect_code"] == "unknown"

    monkeypatch.setenv("SARVAM_API_KEY", "sk_test_dummy_do_not_leak")
    get_settings.cache_clear()
    status_res = client.get("/api/voice/status")
    assert status_res.status_code == 200
    body_text = json.dumps(status_res.json())
    assert "sk_test_dummy_do_not_leak" not in body_text
    assert status_res.json()["provider_mode"] == "sarvam_live"
    assert status_res.json()["sarvam_configured"] is True


def test_tts_validation_and_unavailable_fallback(voice_client):
    client, _ = voice_client

    # Unsupported TTS language (mai-IN supports STT/translate only)
    res_unsupported = client.post(
        "/api/voice/synthesize",
        json={"text": "नमस्ते", "language_code": "mai-IN", "speaker": "shubh"},
    )
    assert res_unsupported.status_code == 422

    # Unsupported speaker
    res_speaker = client.post(
        "/api/voice/synthesize",
        json={"text": "नमस्ते", "language_code": "hi-IN", "speaker": "cloned-celebrity"},
    )
    assert res_speaker.status_code == 422

    # Missing API key returns transparent browser fallback without fake audio
    res_fallback = client.post(
        "/api/voice/synthesize",
        json={"text": "Fundamental rights cover Articles 12 to 35.", "language_code": "en-IN", "speaker": "shubh"},
    )
    assert res_fallback.status_code == 200
    data = res_fallback.json()
    assert data["provider_mode"] == "browser_fallback"
    assert data["audio_base64"] is None


def test_tts_live_mock_chunking_stitching_and_cache(voice_client, monkeypatch):
    client, _ = voice_client
    monkeypatch.setenv("SARVAM_API_KEY", "sk_test_live")
    get_settings.cache_clear()

    sample_wav_b64 = base64.b64encode(_make_wav_bytes(0.4, 22050)).decode("ascii")
    calls: list[Dict[str, Any]] = []

    def fake_post(self, path, *, json_payload=None, files=None, data=None, operation="sarvam"):
        calls.append({"path": path, "json": json_payload})
        return {"request_id": "req-tts", "audios": [sample_wav_b64]}

    monkeypatch.setattr(sarvam_service.SarvamService, "_post_with_retry", fake_post)

    # >2200 chars triggers chunking into >=2 requests and WAV stitching
    long_text = " ".join(["भारतीय संविधान के अनुच्छेद 12 से 35 मौलिक अधिकारों से संबंधित हैं।"] * 40)
    res1 = client.post(
        "/api/voice/synthesize",
        json={"text": long_text, "language_code": "hi-IN", "speaker": "shubh", "cacheable": True},
    )
    assert res1.status_code == 200
    d1 = res1.json()
    assert d1["provider_mode"] == "sarvam_live"
    assert d1["chunks_synthesized"] >= 2
    assert d1["duration_seconds"] >= 0.7
    assert d1["audio_base64"] is not None
    assert d1["cached"] is False
    assert calls[0]["json"]["target_language_code"] == "hi-IN"

    # Second identical call hits cache without extra Sarvam API request
    prev_call_count = len(calls)
    res2 = client.post(
        "/api/voice/synthesize",
        json={"text": long_text, "language_code": "hi-IN", "speaker": "shubh", "cacheable": True},
    )
    assert res2.status_code == 200
    assert res2.json()["cached"] is True
    assert len(calls) == prev_call_count


def test_stt_validation_unavailable_and_live_mock(voice_client, monkeypatch):
    client, _ = voice_client

    # Reject non-audio upload with 415
    bad_file = client.post(
        "/api/voice/transcribe",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        data={"language_code": "hi-IN", "mode": "transcribe"},
    )
    assert bad_file.status_code == 415

    # Reject empty audio with 400
    empty_file = client.post(
        "/api/voice/transcribe",
        files={"file": ("empty.wav", b"", "audio/wav")},
        data={"language_code": "hi-IN", "mode": "transcribe"},
    )
    assert empty_file.status_code == 400

    # Reject overlong WAV (> 28s)
    overlong = client.post(
        "/api/voice/transcribe",
        files={"file": ("long.wav", _make_wav_bytes(30.0, 8000), "audio/wav")},
        data={"language_code": "hi-IN", "mode": "transcribe"},
    )
    assert overlong.status_code == 400

    # Missing key returns demo_unavailable and never fabricates transcript
    valid_wav = _make_wav_bytes(0.6, 16000)
    unavail = client.post(
        "/api/voice/transcribe",
        files={"file": ("q.wav", valid_wav, "audio/wav")},
        data={"language_code": "hi-IN", "mode": "transcribe"},
    )
    assert unavail.status_code == 200
    assert unavail.json()["provider_mode"] == "demo_unavailable"
    assert unavail.json()["transcript"] == ""

    # Mocked live Hinglish codemix transcription
    monkeypatch.setenv("SARVAM_API_KEY", "sk_test_live")
    get_settings.cache_clear()
    monkeypatch.setattr(
        sarvam_service.SarvamService,
        "_post_with_retry",
        lambda self, path, **kwargs: {
            "request_id": "req-stt",
            "transcript": "UPSC Polity mein Article 21 kya hai?",
            "language_code": "hi-IN",
            "language_probability": 0.94,
        },
    )
    ok = client.post(
        "/api/voice/transcribe",
        files={"file": ("hinglish.wav", valid_wav, "audio/wav")},
        data={"language_code": "unknown", "mode": "codemix"},
    )
    assert ok.status_code == 200
    assert ok.json()["transcript"] == "UPSC Polity mein Article 21 kya hai?"
    assert ok.json()["provider_mode"] == "sarvam_live"


def test_translate_models_and_error_handling(voice_client, monkeypatch):
    client, _ = voice_client
    monkeypatch.setenv("SARVAM_API_KEY", "sk_test_live")
    get_settings.cache_clear()

    seen = []

    def fake_post(self, path, *, json_payload=None, files=None, data=None, operation="sarvam"):
        seen.append(json_payload)
        return {"translated_text": "अनुवादित पाठ", "source_language_code": "en-IN"}

    monkeypatch.setattr(sarvam_service.SarvamService, "_post_with_retry", fake_post)

    # Conversational/code-mixed uses mayura:v1 for priority language hi-IN
    r_conv = client.post(
        "/api/voice/translate",
        json={
            "text": "Let's revise Fundamental Rights in 10 minutes.",
            "source_language_code": "en-IN",
            "target_language_code": "hi-IN",
            "style": "code-mixed",
        },
    )
    assert r_conv.status_code == 200
    assert r_conv.json()["model_used"] == "mayura:v1"
    assert seen[-1]["mode"] == "code-mixed"

    # Code-mixed on Assamese smoothly routes to sarvam-translate:v1 with notice
    r_as = client.post(
        "/api/voice/translate",
        json={
            "text": "Welcome to UPSC Prelims practice.",
            "source_language_code": "en-IN",
            "target_language_code": "as-IN",
            "style": "conversational",
        },
    )
    assert r_as.status_code == 200
    assert r_as.json()["model_used"] == "sarvam-translate:v1"
    assert r_as.json()["fallback_notice"] is not None

    # Rate limit error propagation returns 429 cleanly
    def fail_rate_limit(self, path, **kwargs):
        raise sarvam_service.SarvamAPIError("Sarvam API rate limit exceeded.", status_code=429)

    monkeypatch.setattr(sarvam_service.SarvamService, "_post_with_retry", fail_rate_limit)
    r_429 = client.post(
        "/api/voice/translate",
        json={"text": "Test rate limit", "source_language_code": "en-IN", "target_language_code": "ta-IN"},
    )
    assert r_429.status_code == 429


def test_voice_mentor_feedback_campaigns_and_analytics(voice_client, monkeypatch):
    client, _ = voice_client

    # Consent enforcement on feedback
    no_consent = client.post(
        "/api/voice/feedback",
        json={"transcript": "Hindi audio helps a lot", "language_code": "hi-IN", "consent_given": False},
    )
    assert no_consent.status_code == 422

    # Valid feedback + deletion
    fb_ok = client.post(
        "/api/voice/feedback",
        json={
            "transcript": "Hindi voice explanation bahut clear hai for Prelims.",
            "language_code": "hi-IN",
            "consent_given": True,
            "edited_by_user": True,
        },
    )
    assert fb_ok.status_code == 200
    fb_id = fb_ok.json()["id"]
    assert fb_ok.json()["category_is_ai_estimate"] is True
    assert client.get("/api/voice/feedback").status_code == 200
    assert client.delete(f"/api/voice/feedback/{fb_id}").status_code == 200
    assert client.delete(f"/api/voice/feedback/{fb_id}").status_code == 404

    # Regional campaign stays Proposed
    camp = client.post(
        "/api/voice/campaigns",
        json={"topic": "Polity 5-Minute Prelims Check", "language_code": "ta-IN", "region": "Tamil Nadu"},
    )
    assert camp.status_code == 200
    assert camp.json()["status"] == "Proposed"
    camp_id = camp.json()["id"]
    assert client.delete(f"/api/voice/campaigns/{camp_id}").status_code == 200

    # Grounded voice mentor deterministic fallback works even without keys
    turn = client.post(
        "/api/voice/conversation",
        json={
            "transcript": "Explain Fundamental Rights Article 21 simply.",
            "source_language_code": "en-IN",
            "target_language_code": "en-IN",
            "include_audio": False,
        },
    )
    assert turn.status_code == 200
    assert "Not an official SuperKalam mentor" in turn.json()["disclaimer"]

    # Real voice analytics excludes synthetic baselines
    analytics = client.get("/api/voice/analytics")
    assert analytics.status_code == 200
    ad = analytics.json()
    assert ad["data_classification"] == "REAL OBSERVED INTERACTION TELEMETRY"
    assert ad["summary"]["total_voice_operations"] >= 2

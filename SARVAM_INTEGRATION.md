# GrowthLab 2.0 — Sarvam AI Multilingual Voice Intelligence Integration

> **Independent Proof-of-Work Architecture Note**: This integration extends the GrowthLab platform cleanly with server-side **Sarvam AI** Indian-language speech, translation, and multilingual conversational workflows. All analytics baselines remain clearly labeled **synthetic demonstration data**, all growth experiments (including the 6 seeded voice experiments) remain **`Proposed`**, and the AI Voice Mentor is explicitly disclosed as an educational assistant—**not** affiliated with SuperKalam or predictive of official UPSC outcomes.

---

## 1. Official Sarvam AI Documentation & Model Stack

Implementation contracts were verified against official Sarvam AI documentation:
- Documentation: https://docs.sarvam.ai/
- Models Overview: https://docs.sarvam.ai/api/getting-started/models
- Console: https://dashboard.sarvam.ai/

| Capability | Model Identifier | Endpoint | Purpose in GrowthLab |
| --- | --- | --- | --- |
| **Speech-to-Text (STT)** | `saaras:v4` | `POST https://api.sarvam.ai/speech-to-text` | Multilingual dictation (`transcribe`, `codemix`, `translate`, `translit`, `verbatim`), auto-detect (`unknown`), 30s REST cap (25s app cap). |
| **Neural Text-to-Speech (TTS)** | `bulbul:v3` | `POST https://api.sarvam.ai/text-to-speech` | 11 Indian languages + English, 12 verified speakers (default `shubh`), adjustable pace (`0.5x`–`2.0x`), automatic chunking & in-memory WAV stitching. |
| **Formal Translation** | `sarvam-translate:v1` | `POST https://api.sarvam.ai/translate` | Formal educational translation across 22 scheduled Indian languages + English (chunked `<=1600` chars). |
| **Conversational / Code-Mixed Translation** | `mayura:v1` | `POST https://api.sarvam.ai/translate` | Natural colloquial & code-mixed Hinglish/regional phrasing (`modern-colloquial`, `code-mixed`, optional `roman` / `spoken-form` script) across 11 priority languages. |
| **Multilingual Reasoning (Mentor)** | `sarvam-105b` | `POST https://api.sarvam.ai/v1/chat/completions` | Concise UPSC / GrowthLab study assistance backed by deterministic grounded fallback if unavailable. |

---

## 2. System Architecture

```mermaid
flowchart LR
    UI["Next.js App Router UI\n(Voice Studio, Mentor, Translator, Feedback, Campaigns, Voice Analytics)"]
    Proxy["Frontend API Client (src/lib/api.ts)\nZero API Keys Exposed"]
    FastAPI["FastAPI Voice Router (/api/voice/*)\nUpload & Quota Validation"]
    Service["SarvamService (backend/app/services/sarvam_service.py)\nIn-Memory BytesIO + wave Stitching + Bounded Cache"]
    Sarvam["Sarvam AI REST APIs\n(saaras:v4, bulbul:v3, sarvam-translate:v1, mayura:v1, sarvam-105b)"]
    Fallback["Transparent Fallbacks\n(Browser Web Speech / Grounded Local Rules)"]
    DB[("SQLite / PostgreSQL\nVoiceGenerationLog, VoiceFeedback, RegionalCampaign, AnalyticsEvent")]

    UI -->|REST JSON / Multipart Audio| Proxy
    Proxy --> FastAPI
    FastAPI --> Service
    Service -->|api-subscription-key| Sarvam
    Service -.->|Key Missing / Unsupported TTS| Fallback
    Service --> DB
```

### Key Engineering Decisions
- **In-Memory Audio Processing**: Uploaded clips (`WAV`, `WebM`, `MP3`, `OGG/Opus`, `M4A`, `AAC`, `FLAC`) stay strictly in memory (`io.BytesIO` / Python `wave`) and are never written to disk—making deployments safe on ephemeral serverless/container hosts (Render/Vercel).
- **Multi-Chunk WAV Stitching**: Long explanations up to 6,000 characters are split along sentence boundaries (`<=1,800` chars/chunk), synthesized independently via `bulbul:v3`, concatenated frame-by-frame with matching headers in `wave`, and returned as a single playable/downloadable `.wav` stream.
- **Explicit Real vs. Synthetic Separation**: Voice operation counts, latencies, fallback tallies, and browser playback events (`voice_audio_played`, `voice_audio_completed`) are stored in `VoiceGenerationLog` and `AnalyticsEvent` (`is_synthetic=False`) and surfaced separately on `/voice-analytics`.

---

## 3. Language Capability Matrix

Defined centrally in [sarvam_languages.py](backend/app/data/sarvam_languages.py) and exposed via `GET /api/voice/languages`:

| Language | Code | STT (`saaras:v4`) | TTS (`bulbul:v3`) | Formal Translation (`sarvam-translate:v1`) | Code-Mixed (`mayura:v1`) |
| --- | --- | --- | --- | --- | --- |
| English (India) | `en-IN` | Yes | Yes | Yes | Yes |
| Hindi (हिन्दी) | `hi-IN` | Yes | Yes | Yes | Yes |
| Bengali (বাংলা) | `bn-IN` | Yes | Yes | Yes | Yes |
| Tamil (தமிழ்) | `ta-IN` | Yes | Yes | Yes | Yes |
| Telugu (తెలుగు) | `te-IN` | Yes | Yes | Yes | Yes |
| Marathi (मराठी) | `mr-IN` | Yes | Yes | Yes | Yes |
| Gujarati (ગુજરાતી) | `gu-IN` | Yes | Yes | Yes | Yes |
| Kannada (ಕನ್ನಡ) | `kn-IN` | Yes | Yes | Yes | Yes |
| Malayalam (മലയാളം) | `ml-IN` | Yes | Yes | Yes | Yes |
| Punjabi (ਪੰਜਾਬੀ) | `pa-IN` | Yes | Yes | Yes | Yes |
| Odia (ଓଡ଼ିଆ) | `od-IN` | Yes | Yes | Yes | Yes |
| Assamese (অসমীয়া) | `as-IN` | Yes | **No (UI disabled + notice)** | Yes | Formal Only |
| Urdu (اردو) | `ur-IN` | Yes | **No (UI disabled + notice)** | Yes | Formal Only |
| Maithili (मैथिली) | `mai-IN` | Yes | **No (UI disabled + notice)** | Yes | Formal Only |

When a user selects `as-IN`, `ur-IN`, or `mai-IN`, the UI keeps STT & formal translation enabled while cleanly disabling `bulbul:v3` TTS with an inline explanation (`422` validation guard on `POST /api/voice/synthesize`).

---

## 4. Environment Configuration & Safety Controls

Configure Sarvam **only** in server-side `.env` / hosting secret environment variables (see `.env.example`):

```env
SARVAM_API_KEY=
SARVAM_STT_MODEL=saaras:v4
SARVAM_TTS_MODEL=bulbul:v3
SARVAM_TRANSLATION_MODEL=sarvam-translate:v1
SARVAM_CHAT_MODEL=sarvam-105b
SARVAM_DEFAULT_LANGUAGE=hi-IN
SARVAM_VOICE_ENABLED=true
SARVAM_MAX_RECORDING_SECONDS=25
SARVAM_MAX_DAILY_REQUESTS=100
```

Additional backend guardrails enforced in `backend/app/core/config.py` and `backend/app/core/rate_limit.py`:
- **Upload Limit**: `5 MB` max upload (`413`) and `<= 25s` WAV duration validation (`400`), rejecting non-audio MIME types (`415`).
- **Quota Protection**: `SARVAM_MAX_DAILY_REQUESTS` (`100` live calls/day) and `SARVAM_MAX_SESSION_REQUESTS` (`35` live calls/session) prevent accidental credit exhaustion (`429`), paired with non-PII bounded LRU caches for repeated cacheable TTS/translations.
- **Consent & Deletion**: `POST /api/voice/feedback` rejects requests unless `consent_given=true` (`422`), marks themes as AI estimates, and supports immediate record deletion (`DELETE /api/voice/feedback/{id}`).
- **Zero Auto-Play & Explicit Permission**: `VoiceRecorder` captures microphone audio only on explicit button click and immediately stops all `MediaStream` tracks on completion/cancel/unmount; `VoiceAudioPlayer` plays only on explicit click.

---

## 5. Backend API Endpoints

All routes are mounted in `backend/app/api/voice.py`:
- `GET /api/voice/status` — Server readiness, active models, daily quota count, and privacy disclosure (never echoes secrets).
- `GET /api/voice/languages` — Language matrix, 12 verified Bulbul v3 speakers, and payload/duration caps.
- `POST /api/voice/transcribe` — Multipart upload (`file`, `language_code`, `mode`, `session_id`) → `saaras:v4`.
- `POST /api/voice/synthesize` — JSON (`text`, `language_code`, `speaker`, `pace`) → chunked `bulbul:v3` stitched WAV base64 (or browser Web Speech fallback signal when key missing).
- `POST /api/voice/translate` — JSON (`text`, `source_language_code`, `target_language_code`, `style`, `output_script`) → `sarvam-translate:v1` or `mayura:v1`.
- `POST /api/voice/conversation` — Grounded AI Voice Mentor turn (`sarvam-105b` + translation + optional WAV reply + explicit non-official disclaimer).
- `GET / POST / DELETE /api/voice/feedback` — Opt-in spoken feedback capture, English translation, estimated categorization, and deletion.
- `GET / POST / DELETE /api/voice/campaigns` — Localized campaign headlines, CTAs, and voiceover scripts stored strictly with `status="Proposed"`.
- `GET /api/voice/analytics` — Real operational telemetry & playback event funnel separated from synthetic baselines.

---

## 6. Frontend Voice Modules & Upgrades

New routes under **VOICE INTELLIGENCE**:
1. **Voice AI Studio (`/voice-studio`)** — Live STT waveform recorder + file upload + Bulbul TTS synthesizer + language capability table.
2. **AI Voice Mentor (`/voice-mentor`)** — Bilingual UPSC & GrowthLab voice chat with English reference toggle and non-official disclosure.
3. **Voice Translator (`/voice-translator`)** — Speech/Text translation comparing formal (`sarvam-translate:v1`) vs. conversational/code-mixed (`mayura:v1`) + one-click TTS.
4. **Voice Feedback (`/voice-feedback`)** — Consent-gated student feedback submission, transcript editing prior to submit, and instant delete controls.
5. **Regional Campaigns (`/campaigns`)** — Proposed regional campaign brief & voiceover generator (never auto-dispatched).
6. **Voice Analytics (`/voice-analytics`)** — Real observed session KPIs, language distribution chart, playback funnel, and latency log.

Upgrades to existing modules (preserving existing scoring, analytics math, and exports):
- **AI Content Studio (`/content-studio`)** — Added audio content formats plus an inline **Audio Voiceover Studio** to localize and voice any draft.
- **AI Growth Copilot (`/copilot`)** — Added compact push-to-talk query dictation and per-response **Listen** playback preserving SQLite synthetic metrics.
- **UPSC Readiness Assessment (`/assessment`)** — Added non-destructive question/option translation, audio narration for questions/explanations, and optional ungraded oral recall practice; MCQ grading and non-predictive disclaimers remain unchanged.
- **Study Plan Generator (`/study-plan`)** — Added preferred audio language selector, overall schedule narration, and per-day listen & `.wav` download controls.
- **Growth Experiments (`/experiments`)** — Seeded 6 new `Proposed` voice experiments ranked by ICE score (`Hindi voice-assisted onboarding`, `Voice-enabled UPSC readiness assessment`, `Multilingual daily current affairs audio`, `Regional-language landing pages`, `Voice feedback collection`, `Multilingual study plan narration`).

---

## 7. Unit Cost Modeling (100 / 1,000 / 10,000 Interactions)

### Published Rate Inputs & Explicit Assumptions
- **Published Sarvam rates** (from `docs.sarvam.ai` pricing search during integration):
  - `saaras:v4` STT: **₹30 / hour** (`₹0.50 / min`, `₹0.00833 / sec`)
  - Translation (`sarvam-translate:v1`): **₹20 / 10,000 characters** (`₹0.002 / char`)
  - `sarvam-105b` Chat: **₹10 / 1M input tokens** and **₹25 / 1M output tokens**
  - Starter account allocation: **₹100** free non-expiring credits
- **Explicit modeled unit assumptions** for a typical **1-turn bilingual student voice interaction**:
  - Spoken query duration: **10 seconds** (`₹0.0833`)
  - Query + answer translation volume: **500 characters** (`₹1.00` at ₹20/10k chars; **₹0.00** when interaction stays in English)
  - Reasoning turn (`sarvam-105b`): **350 input + 1,000 completion tokens** (`₹0.0285`)
  - TTS narration (`bulbul:v3`): **400 synthesized characters** — public per-character Bulbul pricing varies by plan/tier, so **₹1.50 / 1,000 chars (`₹0.60` per 400-char reply)** is used cleanly as a conservative modeling assumption in code (`sarvam_service.py`) and here.

| Interaction Scale | STT (`10s`/turn) | Translation (`500` chars) | Reasoning (`sarvam-105b`) | TTS Assumed (`400` chars) | Estimated Uncached Total |
| --- | --- | --- | --- | --- | --- |
| **100 interactions** | ₹8.33 | ₹100.00 | ₹2.85 | ₹60.00 *(est.)* | **~₹171.18** |
| **1,000 interactions** | ₹83.33 | ₹1,000.00 | ₹28.50 | ₹600.00 *(est.)* | **~₹1,711.83** |
| **10,000 interactions** | ₹833.33 | ₹10,000.00 | ₹285.00 | ₹6,000.00 *(est.)* | **~₹17,118.33** |

> **Cost Optimization Note**: Repeated static assets (assessment prompts, daily current affairs audio, study plan templates) hit GrowthLab's content-hashed cache (`cacheable=True`), cutting per-replay TTS & translation marginal cost toward **₹0** on cached hits.

---

## 8. Verified Test & Check Summary

All tests ran cleanly after the final code edit:
- **Backend Pytest (`python -m pytest -v`)**: **15 passed** across existing GrowthLab endpoints and `tests/test_voice.py` (language registry, secret non-exposure, unsupported `mai-IN` 422 guard, MIME/size/duration validation, multi-chunk WAV stitching & cache hits, Sarvam 429 error propagation, consent enforcement + delete lifecycle, `Proposed` campaign invariant, and real-vs-synthetic telemetry separation).
- **Live Sarvam API Verification**: Verified live 200 responses against `api.sarvam.ai` for `sarvam-translate:v1`, `mayura:v1` code-mixed translation, `bulbul:v3` WAV synthesis (`180,268` WAV bytes), round-trip `saaras:v4` Hindi STT transcription, and `sarvam-105b` grounded mentorship.
- **Frontend TypeScript / Lint / Vitest / Build**: `npm run typecheck` (0 errors), `npm run lint` (0 warnings/errors), `npm run test` (**7 passed** across navigation, components, `LanguageSelector`, `VoiceRecorder`, and `VoiceAudioPlayer`), and `npm run build` (26 Next.js routes compiled cleanly).
- **Playwright End-to-End (`npx playwright test`)**: **2 passed** (`mobile-chromium` in 12.6s and `desktop-chromium` in 1.6m) covering all core and Voice Intelligence routes with zero console/page errors and mobile zero-overflow verification.

---

## 9. Known Limitations & Future Improvements

- Uses REST endpoints (`<= 30s` audio per request) rather than Sarvam WebSocket streaming for sub-second partial transcription.
- Browser microphone capture (`navigator.mediaDevices.getUserMedia`) requires HTTPS or `localhost`; audio file upload and text inputs act as guaranteed backups everywhere.
- `bulbul:v3` neural TTS excludes Assamese (`as-IN`), Urdu (`ur-IN`), and Maithili (`mai-IN`); those languages operate cleanly in STT and formal text translation mode.

import { useEffect, useState } from "react";

const ENV_API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
const PUBLIC_DEMO_API_URL = "https://superkalam-growth-lab-api.onrender.com";

export const API_BASE_URL = ENV_API_URL || "http://localhost:8000";

export function getApiBaseUrl(): string {
  if (ENV_API_URL) return ENV_API_URL;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      return PUBLIC_DEMO_API_URL;
    }
  }
  return "http://localhost:8000";
}

export function useApiBaseUrl(): string {
  const [baseUrl, setBaseUrl] = useState(API_BASE_URL);
  useEffect(() => {
    setBaseUrl(getApiBaseUrl());
  }, []);
  return baseUrl;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
  } catch (err) {
    // Retry once after brief pause if free-tier backend is waking from sleep
    await new Promise((resolve) => setTimeout(resolve, 2500));
    try {
      res = await fetch(url, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(init?.headers || {}),
        },
        cache: "no-store",
      });
    } catch {
      throw err;
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || JSON.stringify(errBody);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export interface AIStatus {
  provider: string;
  demo_mode: boolean;
  ollama_base_url: string;
  configured_model: string;
  ollama_available: boolean;
  model_installed: boolean;
  active_mode: "ollama_live" | "rule_based_demo_fallback";
  available_models: string[];
  status_message: string;
}

export interface MetricWithDelta {
  value: number;
  previous_value: number;
  delta_pct: number;
  unit: string;
  label: string;
}

export interface ChannelBreakdown {
  channel_slug: string;
  channel_name: string;
  category: string;
  is_paid: boolean;
  visitors: number;
  signups: number;
  activated_users: number;
  paid_conversions: number;
  referrals: number;
  conversion_rate_pct: number;
  activation_rate_pct: number;
  spend_inr: number;
  cac_inr: number;
  revenue_inr: number;
  ltv_cac_ratio: number;
  avg_engagement_minutes: number;
  attribution_note: string;
}

export interface FunnelStage {
  stage: string;
  users: number;
  stage_conversion_pct: number;
  overall_conversion_pct: number;
  drop_off_pct: number;
  previous_users: number;
  delta_pct: number;
  proposed_improvements: string[];
}

export interface OverviewData {
  is_synthetic_data: boolean;
  data_disclaimer: string;
  period_days: number;
  start_date: string;
  end_date: string;
  previous_start_date: string;
  previous_end_date: string;
  kpis: Record<string, MetricWithDelta>;
  trends: Array<{
    date: string;
    visitors: number;
    signups: number;
    activated_users: number;
    dau: number;
    paid_conversions: number;
    referrals: number;
    spend_inr: number;
    revenue_inr: number;
  }>;
  channel_breakdown: ChannelBreakdown[];
  funnel_summary: FunnelStage[];
  recent_experiments: Array<{
    id: number;
    name: string;
    funnel_stage: string;
    ice_score: number;
    status: string;
    is_proposed_only: boolean;
  }>;
  ai_insights: Array<{ type: string; title: string; detail: string }>;
}

export interface ExperimentItem {
  id: number;
  name: string;
  objective: string;
  problem_statement: string;
  hypothesis: string;
  funnel_stage: "Acquisition" | "Activation" | "Retention" | "Revenue" | "Referral";
  target_audience: string;
  primary_metric: string;
  secondary_metrics: string[];
  impact_score: number;
  confidence_score: number;
  ease_score: number;
  ice_score: number;
  estimated_cost: number;
  estimated_effort: string;
  execution_plan: string;
  success_criteria: string;
  start_date: string | null;
  end_date: string | null;
  owner: string;
  status: "Proposed" | "Designing" | "Running" | "Analyzed" | "Archived";
  results_summary: string;
  learnings: string;
  next_steps: string;
  is_proposed_only: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContentDraft {
  id: number;
  topic: string;
  target_audience: string;
  content_format: string;
  language: string;
  tone: string;
  content_length: string;
  target_keyword: string;
  cta: string;
  title: string;
  content_body: string;
  keywords: string[];
  suggested_channel: string;
  source_references: string[];
  review_status: "pending_review" | "approved" | "rejected";
  generation_mode: string;
  model_used: string;
  scheduled_date: string | null;
  created_at: string;
  updated_at: string;
  fact_check_notice: string;
}

export async function apiUploadForm<T>(path: string, formData: FormData): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, {
    method: "POST",
    body: formData,
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `Upload failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || JSON.stringify(errBody);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

export function getVoiceSessionId(): string {
  if (typeof window === "undefined") return "ssr-voice-session";
  const key = "growthlab-voice-session-id";
  let existing = window.sessionStorage.getItem(key);
  if (!existing) {
    existing = `glv-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, existing);
  }
  return existing;
}

export async function trackVoiceEvent(
  event_name: string,
  properties: Record<string, unknown>
): Promise<void> {
  try {
    await apiFetch("/api/events", {
      method: "POST",
      body: JSON.stringify({
        event_name,
        event_category: "voice_intelligence",
        user_pseudo_id: getVoiceSessionId(),
        channel_slug: "voice-studio",
        properties,
      }),
    });
  } catch {
    // telemetry is strictly best-effort and non-blocking
  }
}

export interface VoiceLanguageItem {
  code: string;
  name: string;
  native_name: string;
  region: string;
  priority: boolean;
  stt_supported: boolean;
  tts_supported: boolean;
  translate_supported: boolean;
  code_mixed_supported: boolean;
  tts_note: string;
}

export interface VoiceSpeakerOption {
  id: string;
  label: string;
  style: string;
}

export interface VoiceLanguagesResponse {
  languages: VoiceLanguageItem[];
  speakers: VoiceSpeakerOption[];
  auto_detect_code: string;
  stt_modes: string[];
  translation_models: Array<{ id: string; label: string; description: string }>;
  limits: {
    max_recording_seconds: number;
    max_upload_bytes: number;
    max_tts_chars_per_request: number;
    max_tts_chars_per_chunk: number;
    max_daily_requests: number;
    max_session_requests: number;
  };
}

export interface VoiceStatusResponse {
  voice_enabled: boolean;
  sarvam_configured: boolean;
  provider_mode: "sarvam_live" | "demo_unavailable";
  stt_model: string;
  tts_model: string;
  translation_model: string;
  chat_model: string;
  default_language: string;
  max_recording_seconds: number;
  max_daily_requests: number;
  daily_requests_used: number;
  daily_requests_remaining: number;
  session_requests_limit: number;
  status_message: string;
  privacy_notice: string;
}

export interface TranscribeResponse {
  transcript: string;
  language_code: string;
  language_probability: number | null;
  mode: string;
  model_used: string;
  provider_mode: string;
  latency_ms: number;
  request_id: string | null;
  warning: string | null;
}

export interface SynthesizeResponse {
  audio_base64: string | null;
  audio_mime_type: string;
  duration_seconds: number;
  character_count: number;
  chunks_synthesized: number;
  language_code: string;
  speaker: string;
  model_used: string;
  provider_mode: "sarvam_live" | "browser_fallback" | "demo_unavailable";
  cached: boolean;
  latency_ms: number;
  estimated_cost_inr: number;
  fallback_notice: string | null;
}

export interface TranslateResponse {
  original_text: string;
  translated_text: string;
  source_language_code: string;
  target_language_code: string;
  model_used: string;
  style: string;
  provider_mode: string;
  cached: boolean;
  latency_ms: number;
  estimated_cost_inr: number;
  fallback_notice: string | null;
}

export interface VoiceConversationResponse {
  confirmed_transcript: string;
  response_text_english: string;
  response_text_localized: string;
  target_language_code: string;
  tts_supported_for_target: boolean;
  audio_base64: string | null;
  audio_mime_type: string;
  audio_duration_seconds: number;
  reasoning_mode: string;
  translation_mode: string;
  tts_mode: string;
  disclaimer: string;
  sources: string[];
  latency_ms: number;
}

export interface VoiceFeedbackItem {
  id: number;
  user_pseudo_id: string;
  consent_given: boolean;
  language_code: string;
  original_transcript: string;
  english_translation: string;
  edited_by_user: boolean;
  category: string;
  category_is_ai_estimate: boolean;
  ai_summary: string;
  ai_mode: string;
  latency_ms: number;
  created_at: string;
}

export interface RegionalCampaignItem {
  id: number;
  title: string;
  language_code: string;
  region: string;
  channel: string;
  target_audience: string;
  asset_type: string;
  headline: string;
  body_copy: string;
  cta: string;
  voiceover_script: string;
  hypothesis: string;
  primary_kpi: string;
  measurement_window: string;
  status: string;
  generation_mode: string;
  created_at: string;
}

export interface VoiceAnalyticsData {
  data_classification: string;
  data_disclosure: string;
  summary: {
    total_voice_operations: number;
    live_sarvam_requests: number;
    cached_responses: number;
    fallback_responses: number;
    failed_requests: number;
    avg_latency_ms: number;
    total_audio_seconds: number;
    total_estimated_cost_inr: number;
    feedback_entries_count: number;
    regional_campaigns_drafted: number;
    daily_quota_used: number;
    daily_quota_limit: number;
  };
  operation_breakdown: Array<{ operation: string; count: number }>;
  language_breakdown: Array<{
    language_code: string;
    language_name: string;
    requests: number;
    avg_latency_ms: number;
    audio_seconds: number;
    share_pct: number;
  }>;
  voice_event_funnel: Record<string, number>;
  recent_logs: Array<{
    id: number;
    feature_area: string;
    operation_type: string;
    language_code: string;
    target_language_code: string | null;
    model_used: string;
    provider_mode: string;
    status: string;
    latency_ms: number;
    audio_duration_sec: number;
    estimated_cost_inr: number;
    is_cached: boolean;
    created_at: string;
  }>;
}

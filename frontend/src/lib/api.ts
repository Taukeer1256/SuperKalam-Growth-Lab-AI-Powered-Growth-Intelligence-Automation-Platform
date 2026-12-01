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

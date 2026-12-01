"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Clock, Coins, Mic, Radio, RefreshCw } from "lucide-react";
import { CHART_THEME, TOOLTIP_STYLE } from "@/components/charts/AnalyticsCharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PastelIcon,
} from "@/components/ui/primitives";
import { DashboardSkeleton, EmptyState, ErrorState, PageHeader } from "@/components/ui/StateBanners";
import { VoiceAnalyticsData, apiFetch } from "@/lib/api";

export default function VoiceAnalyticsPage() {
  const [data, setData] = useState<VoiceAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<VoiceAnalyticsData>("/api/voice/analytics");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load voice analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Voice Intelligence Analytics"
          description="Operational telemetry from real session interactions across STT, TTS, Translation, AI Voice Mentor, and Voice Feedback."
        />
        <DashboardSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Voice Intelligence Analytics"
          description="Live interaction telemetry recorded strictly from in-app Sarvam voice calls—kept separate from synthetic GrowthLab baselines."
        />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const s = data?.summary;
  const funnelRows = data
    ? [
        { stage: "STT Completed", count: data.voice_event_funnel.voice_stt_completed || 0 },
        { stage: "TTS Generated", count: data.voice_event_funnel.voice_tts_generated || 0 },
        { stage: "Audio Played", count: data.voice_event_funnel.voice_audio_played || 0 },
        { stage: "Audio Completed", count: data.voice_event_funnel.voice_audio_completed || 0 },
        { stage: "Mentor Turns", count: data.voice_event_funnel.voice_mentor_turn || 0 },
        { stage: "Feedback Opt-in", count: data.voice_event_funnel.voice_feedback_submitted || 0 },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voice Intelligence Analytics"
        description="Operational telemetry from real session interactions across STT, TTS, Translation, AI Voice Mentor, and Voice Feedback."
        actions={
          <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Telemetry
          </Button>
        }
      />

      {/* Explicit Real vs Synthetic Separation Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint/30 bg-pastel-mint px-4 py-3 text-xs text-foreground">
        <div>
          <strong>{data?.data_classification || "REAL OBSERVED INTERACTION TELEMETRY"}: </strong>
          {data?.data_disclosure ||
            "Strictly separated from the 95-day synthetic Growth Overview dataset."}
        </div>
        {s && (
          <Badge variant="outline" className="bg-surface tabular-nums">
            Daily API Quota: {s.daily_quota_used} / {s.daily_quota_limit}
          </Badge>
        )}
      </div>

      {/* 4 Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Voice Operations</span>
              <PastelIcon tone="purple" size="sm">
                <Radio className="h-4 w-4" />
              </PastelIcon>
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {s?.total_voice_operations ?? "—"}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              {s?.live_sarvam_requests ?? 0} live · {s?.cached_responses ?? 0} cached
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Average Latency</span>
              <PastelIcon tone="cyan" size="sm">
                <Clock className="h-4 w-4" />
              </PastelIcon>
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {s ? `${s.avg_latency_ms} ms` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              {s?.fallback_responses ?? 0} fallback · {s?.failed_requests ?? 0} errors
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Audio Processed</span>
              <PastelIcon tone="mint" size="sm">
                <Activity className="h-4 w-4" />
              </PastelIcon>
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {s ? `${s.total_audio_seconds}s` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              {s?.feedback_entries_count ?? 0} feedback · {s?.regional_campaigns_drafted ?? 0} drafts
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Est. Sarvam Spend</span>
              <PastelIcon tone="coral" size="sm">
                <Coins className="h-4 w-4" />
              </PastelIcon>
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {s ? `₹${s.total_estimated_cost_inr.toFixed(2)}` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Modeled estimate at published API rates
            </div>
          </CardContent>
        </Card>
      </div>

      {data && data.summary.total_voice_operations === 0 ? (
        <EmptyState
          title="No Voice Intelligence interactions recorded yet"
          description="Run speech-to-text, text-to-speech, translation, or AI Voice Mentor turns to observe live session telemetry here."
          action={
            <Link
              href="/voice-studio"
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-medium text-white hover:bg-primary-hover"
            >
              <Mic className="h-3.5 w-3.5" /> Open Voice AI Studio
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Language Usage Distribution (Real Sessions)</CardTitle>
                <CardDescription>Request count per language code across all voice features.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.language_breakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.gridStroke} />
                    <XAxis dataKey="language_code" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="requests" name="Requests" fill={CHART_THEME.indigo} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Real Voice Feature &amp; Playback Funnel</CardTitle>
                <CardDescription>Tracked directly from verified API calls and browser playback events.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funnelRows} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.gridStroke} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <YAxis type="category" dataKey="stage" width={110} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="Events" fill={CHART_THEME.coral} radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Voice API Operations Log</CardTitle>
              <CardDescription>Last 15 operations (no raw user audio payloads retained).</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Feature</th>
                    <th className="py-2 pr-3 font-medium">Operation</th>
                    <th className="py-2 pr-3 font-medium">Language</th>
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 pr-3 font-medium">Mode</th>
                    <th className="py-2 pr-3 font-medium text-right">Latency</th>
                    <th className="py-2 text-right">Cost (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data?.recent_logs.map((row) => (
                    <tr key={row.id} className="hover:bg-elevated/60">
                      <td className="py-2 pr-3 font-medium text-foreground">{row.feature_area}</td>
                      <td className="py-2 pr-3 uppercase text-[11px] text-muted-foreground">{row.operation_type}</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        {row.language_code}
                        {row.target_language_code ? ` → ${row.target_language_code}` : ""}
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">{row.model_used}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={row.provider_mode === "sarvam_live" ? "success" : "secondary"}>
                          {row.is_cached ? "cached" : row.provider_mode}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{row.latency_ms}ms</td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">
                        ₹{row.estimated_cost_inr.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

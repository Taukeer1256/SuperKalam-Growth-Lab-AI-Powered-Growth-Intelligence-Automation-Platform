"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CHART_THEME, TOOLTIP_STYLE } from "@/components/charts/AnalyticsCharts";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

interface RetentionData {
  is_synthetic_data: boolean;
  data_disclaimer: string;
  period_days: number;
  d1_retention_pct: number;
  d7_retention_pct: number;
  d30_retention_pct: number;
  churn_rate_pct: number;
  dau_latest: number;
  wau_latest: number;
  mau_latest: number;
  dau_mau_stickiness_pct: number;
  active_user_trends: Array<{ date: string; dau: number; wau: number; mau: number }>;
  retention_curve: Array<{ day: string; day_num: number; retention_pct: number }>;
  cohort_heatmap: Array<{
    cohort_week: string;
    cohort_size: number;
    retention_by_week: Array<number | null>;
  }>;
  engagement_distribution: Array<{ bucket: string; users: number }>;
  session_frequency: Array<{ frequency: string; users: number }>;
  interventions: Array<{ title: string; mechanism: string; ethics_guardrail: string }>;
}

function heatCellColor(val: number | null): string {
  if (val === null) return "bg-elevated text-text-muted";
  if (val >= 70) return "bg-[#28B88A] text-white font-semibold";
  if (val >= 45) return "bg-[#45CDB0]/45 text-foreground";
  if (val >= 28) return "bg-pastel-mint text-[#1D8E71] dark:text-[#45CDB0]";
  if (val >= 15) return "bg-pastel-yellow text-[#9B6E09] dark:text-[#F8CD59]";
  return "bg-pastel-coral text-[#C95238] dark:text-[#FF9276]";
}

export default function RetentionPage() {
  const [periodDays, setPeriodDays] = useState(30);
  const [data, setData] = useState<RetentionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RetentionData>(`/api/analytics/retention?period_days=${days}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load retention analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(periodDays);
  }, [periodDays, load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retention & cohort analytics"
        description="DAU/WAU/MAU stickiness, D1/D7/D30 return decay, weekly cohort heatmaps, and non-manipulative retention levers."
        actions={
          <div className="inline-flex rounded-full border border-border bg-surface p-1 shadow-soft">
            {[14, 30, 60].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setPeriodDays(d)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                  periodDays === d
                    ? "bg-coral text-white shadow-soft"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => load(periodDays)} />}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
            {[
              ["D1 Retention", `${data.d1_retention_pct.toFixed(1)}%`],
              ["D7 Retention", `${data.d7_retention_pct.toFixed(1)}%`],
              ["D30 Retention", `${data.d30_retention_pct.toFixed(1)}%`],
              ["DAU / MAU", `${data.dau_mau_stickiness_pct.toFixed(1)}%`],
              ["Latest WAU / MAU", `${data.wau_latest} / ${data.mau_latest}`],
              ["Period Churn", `${data.churn_rate_pct.toFixed(1)}%`],
            ].map(([label, val]) => (
              <Card key={label}>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">{label}</div>
                  <div className="mt-1.5 text-xl font-semibold tabular-nums">{val}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>DAU, WAU &amp; MAU active learner trends</CardTitle>
                <CardDescription>Distinct active learners computed from timestamped events</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.active_user_trends} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => v.slice(5)}
                      minTickGap={24}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Area type="monotone" dataKey="mau" name="MAU" stroke={CHART_THEME.indigo} fill={CHART_THEME.indigo} fillOpacity={0.12} isAnimationActive={false} />
                    <Area type="monotone" dataKey="wau" name="WAU" stroke={CHART_THEME.emerald} fill={CHART_THEME.emerald} fillOpacity={0.16} isAnimationActive={false} />
                    <Area type="monotone" dataKey="dau" name="DAU" stroke={CHART_THEME.amber} fill={CHART_THEME.amber} fillOpacity={0.18} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>N-day retention decay curve (D0 → D45)</CardTitle>
                <CardDescription>Percentage of eligible signups returning on Day N</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.retention_curve} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      unit="%"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="retention_pct"
                      name="Retention (%)"
                      stroke={CHART_THEME.emerald}
                      strokeWidth={2.5}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Weekly Cohort Heatmap with Accessible Legend */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Weekly cohort retention heatmap (Week 0 – Week 7)</CardTitle>
                <CardDescription>
                  Share of each weekly signup cohort returning for ≥1 study session in Week +N
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-[#28B88A]" /> ≥70%
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-[#45CDB0]/50" /> 45–69%
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-pastel-mint border border-mint/40" /> 28–44%
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-pastel-yellow border border-yellow/40" /> 15–27%
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded bg-pastel-coral border border-coral/40" /> &lt;15%
                </span>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 text-left font-medium">Cohort Week</th>
                    <th className="py-2 px-2 font-medium">Size</th>
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <th key={idx} className="py-2 px-2 font-medium">W+{idx}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.cohort_heatmap.map((row) => (
                    <tr key={row.cohort_week}>
                      <td className="py-2 pr-3 text-left font-mono text-[11px] font-medium text-foreground">
                        {row.cohort_week}
                      </td>
                      <td className="py-2 px-2 text-muted-foreground tabular-nums">
                        {row.cohort_size}
                      </td>
                      {row.retention_by_week.map((pct, i) => (
                        <td key={i} className="p-1">
                          <div
                            aria-label={`Cohort ${row.cohort_week} Week +${i}: ${
                              pct !== null ? `${pct.toFixed(0)}%` : "No data yet"
                            }`}
                            className={cn(
                              "rounded-md py-1.5 font-medium tabular-nums",
                              heatCellColor(pct)
                            )}
                          >
                            {pct !== null ? `${pct.toFixed(0)}%` : "—"}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Study engagement duration</CardTitle>
                <CardDescription>Average minutes per study session across signed-up learners</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.engagement_distribution} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: CHART_THEME.axisText }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: CHART_THEME.axisText }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="users" name="Learners" fill={CHART_THEME.indigoSolid} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Study session frequency</CardTitle>
                <CardDescription>Number of completed study sessions per learner</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.session_frequency} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis dataKey="frequency" tick={{ fontSize: 11, fill: CHART_THEME.axisText }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: CHART_THEME.axisText }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="users" name="Learners" fill={CHART_THEME.emerald} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" /> Ethical retention interventions
              </CardTitle>
              <CardDescription>
                Designed around aspirant progress &amp; voluntary habits without manipulative streaks
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {data.interventions.map((inv, idx) => (
                <div key={idx} className="rounded-lg border border-border bg-elevated/35 p-3.5 text-xs space-y-2">
                  <div className="font-semibold text-foreground">{inv.title}</div>
                  <p className="text-muted-foreground leading-relaxed">{inv.mechanism}</p>
                  <Badge variant="success" className="text-[10px] whitespace-normal text-left">
                    Guardrail: {inv.ethics_guardrail}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

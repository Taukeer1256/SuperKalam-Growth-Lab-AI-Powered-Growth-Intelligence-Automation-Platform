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
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, SyntheticDataBanner } from "@/components/ui/StateBanners";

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
  if (val === null) return "bg-muted/20 text-muted-foreground";
  if (val >= 70) return "bg-emerald-500/80 text-white";
  if (val >= 45) return "bg-emerald-500/55 text-foreground";
  if (val >= 28) return "bg-emerald-500/35 text-foreground";
  if (val >= 15) return "bg-amber-500/25 text-foreground";
  return "bg-rose-500/20 text-foreground";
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
      <SyntheticDataBanner
        title="Retention & Cohort Telemetry (Synthetic Events)"
        subtitle="Computed directly from timestamped synthetic study_session and signup_completed events in SQLite."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Retention &amp; Cohort Analytics</h2>
          <p className="text-xs text-muted-foreground">
            DAU/WAU/MAU trends, D1/D7/D30 curve, weekly cohort heatmap, and non-manipulative retention levers.
          </p>
        </div>
        <div className="flex gap-2">
          {[14, 30, 60].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={periodDays === d ? "default" : "outline"}
              onClick={() => setPeriodDays(d)}
            >
              Last {d}d
            </Button>
          ))}
        </div>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => load(periodDays)} />}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">D1 Retention</div><div className="mt-1 text-xl font-bold">{data.d1_retention_pct.toFixed(1)}%</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">D7 Retention</div><div className="mt-1 text-xl font-bold">{data.d7_retention_pct.toFixed(1)}%</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">D30 Retention</div><div className="mt-1 text-xl font-bold">{data.d30_retention_pct.toFixed(1)}%</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">DAU / MAU</div><div className="mt-1 text-xl font-bold">{data.dau_mau_stickiness_pct.toFixed(1)}%</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">Latest WAU / MAU</div><div className="mt-1 text-xl font-bold">{data.wau_latest} / {data.mau_latest}</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-[11px] text-muted-foreground">Period Churn</div><div className="mt-1 text-xl font-bold">{data.churn_rate_pct.toFixed(1)}%</div></CardContent></Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>DAU, WAU &amp; MAU Active Learner Trends</CardTitle>
                <CardDescription>Distinct active learners computed from timestamped events</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.active_user_trends}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Area type="monotone" dataKey="mau" name="MAU" stroke="#6366f1" fill="#6366f1" fillOpacity={0.12} isAnimationActive={false} />
                    <Area type="monotone" dataKey="wau" name="WAU" stroke="#10b981" fill="#10b981" fillOpacity={0.18} isAnimationActive={false} />
                    <Area type="monotone" dataKey="dau" name="DAU" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.22} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>N-Day Retention Decay Curve (D0 → D45)</CardTitle>
                <CardDescription>Percentage of eligible signups returning on Day N</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.retention_curve}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Line type="monotone" dataKey="retention_pct" name="Retention (%)" stroke="#10b981" strokeWidth={2.5} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Weekly Cohort Heatmap */}
          <Card>
            <CardHeader>
              <CardTitle>Weekly Cohort Retention Heatmap (Week 0 – Week 7)</CardTitle>
              <CardDescription>Share of each weekly signup cohort returning for at least 1 study session in Week +N</CardDescription>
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
                <tbody className="divide-y">
                  {data.cohort_heatmap.map((row) => (
                    <tr key={row.cohort_week}>
                      <td className="py-2 pr-3 text-left font-mono text-[11px] font-medium">
                        {row.cohort_week}
                      </td>
                      <td className="py-2 px-2 text-muted-foreground">{row.cohort_size}</td>
                      {row.retention_by_week.map((pct, i) => (
                        <td key={i} className="p-1">
                          <div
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
                <CardTitle>Study Engagement Duration Distribution</CardTitle>
                <CardDescription>Average minutes per study session across signed-up learners</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.engagement_distribution}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="users" name="Learners" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Study Session Frequency Distribution</CardTitle>
                <CardDescription>Number of completed study sessions per learner</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.session_frequency}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="frequency" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="users" name="Learners" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Ethical Retention Interventions (Zero Dark Patterns)
              </CardTitle>
              <CardDescription>
                Designed around aspirant progress &amp; voluntary habits without manipulative streaks or guilt messaging
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {data.interventions.map((inv, idx) => (
                <div key={idx} className="rounded-lg border bg-muted/30 p-3.5 text-xs space-y-1.5">
                  <div className="font-semibold text-foreground">{inv.title}</div>
                  <p className="text-muted-foreground">{inv.mechanism}</p>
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

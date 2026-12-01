"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FlaskConical,
  Lightbulb,
  Sparkles,
} from "lucide-react";
import { OverviewData, apiFetch, useApiBaseUrl } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, SyntheticDataBanner } from "@/components/ui/StateBanners";

const KPI_ORDER = [
  "total_visitors",
  "new_signups",
  "activated_users",
  "dau",
  "mau",
  "signup_conversion_rate",
  "activation_rate",
  "d1_retention",
  "d7_retention",
  "d30_retention",
  "cac",
  "ltv",
  "free_to_paid_conversion",
  "mrr",
  "churn_rate",
  "referral_conversion",
];

function formatKpiValue(value: number, unit: string): string {
  if (unit === "INR") return formatINR(value);
  if (unit === "%") return `${value.toFixed(2)}%`;
  return formatNumber(value);
}

export default function OverviewPage() {
  const apiBaseUrl = useApiBaseUrl();
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<OverviewData>(`/api/analytics/overview?period_days=${days}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load overview metrics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(periodDays);
  }, [periodDays, loadData]);

  return (
    <div className="space-y-6">
      <SyntheticDataBanner />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Executive Growth Overview</h2>
          <p className="text-xs text-muted-foreground">
            {data
              ? `Window: ${data.start_date} to ${data.end_date} vs prior ${data.period_days} days (${data.previous_start_date} to ${data.previous_end_date})`
              : "Computed dynamically from synthetic SQLite acquisition & learning telemetry."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={periodDays === d ? "default" : "outline"}
              onClick={() => setPeriodDays(d)}
            >
              Last {d}d
            </Button>
          ))}
          <a
            href={`${apiBaseUrl}/api/analytics/overview/export?period_days=${periodDays}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        </div>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => loadData(periodDays)} />}

      {!loading && !error && data && (
        <>
          {/* 16 Computed KPI Cards */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {KPI_ORDER.filter((k) => data.kpis[k]).map((key) => {
              const item = data.kpis[key];
              const inverseGood = key === "cac" || key === "churn_rate";
              const isPositive = inverseGood ? item.delta_pct <= 0 : item.delta_pct >= 0;

              return (
                <Card key={key} className="hover:border-primary/40">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {item.label}
                      </span>
                      <Badge variant={isPositive ? "success" : "destructive"} className="px-2 py-0 text-[10px]">
                        {item.delta_pct >= 0 ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {item.delta_pct >= 0 ? "+" : ""}
                        {item.delta_pct.toFixed(1)}%
                      </Badge>
                    </div>
                    <div className="mt-2 text-2xl font-bold tracking-tight">
                      {formatKpiValue(item.value, item.unit)}
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      Prior: {formatKpiValue(item.previous_value, item.unit)}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Trend & Channel Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily Visitors, Signups &amp; Activated Learners</CardTitle>
                <CardDescription>
                  Synthetic daily progression computed from seeded sessions &amp; events
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trends}>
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
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name="Visitors"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.14}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="signups"
                      name="Signups"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="activated_users"
                      name="Activated"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Acquisition Channel Signups &amp; Activation</CardTitle>
                <CardDescription>
                  Channel breakdown (Organic, YouTube, Instagram, Direct, Referrals, Email, Paid)
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.channel_breakdown} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="channel_name" type="category" width={105} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="signups" name="Signups" fill="#6366f1" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                    <Bar dataKey="activated_users" name="Activated" fill="#10b981" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Funnel Snapshot + Insights + Top Proposed Experiments */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>AARRR Funnel Snapshot</CardTitle>
                  <CardDescription>5-stage progression</CardDescription>
                </div>
                <Link href="/funnel" className="text-xs font-medium text-primary hover:underline">
                  Simulate →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.funnel_summary.map((stage) => (
                  <div key={stage.stage} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{stage.stage}</span>
                      <span className="text-muted-foreground">
                        {formatNumber(stage.users)} ({stage.stage_conversion_pct.toFixed(1)}% conv)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${Math.max(5, stage.overall_conversion_pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-primary" /> Grounded Insights
                  </CardTitle>
                  <CardDescription>Observations separated from hypotheses</CardDescription>
                </div>
                <Link href="/copilot" className="text-xs font-medium text-primary hover:underline">
                  Ask Copilot →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.ai_insights.map((ins, i) => (
                  <div key={i} className="rounded-lg border bg-muted/30 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                        {ins.title}
                      </span>
                      <Badge variant={ins.type === "observation" ? "secondary" : "default"}>
                        {ins.type}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground leading-relaxed">{ins.detail}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <FlaskConical className="h-4 w-4 text-primary" /> Top Proposed Experiments
                  </CardTitle>
                  <CardDescription>Ranked by ICE (Proposed, not executed)</CardDescription>
                </div>
                <Link href="/experiments" className="text-xs font-medium text-primary hover:underline">
                  View all 15 →
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.recent_experiments.map((exp) => (
                  <Link
                    key={exp.id}
                    href={`/experiments/${exp.id}`}
                    className="flex items-center justify-between rounded-lg border p-2.5 text-xs transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-medium">{exp.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {exp.funnel_stage} · {exp.status}
                      </div>
                    </div>
                    <Badge variant="default">ICE {exp.ice_score}</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

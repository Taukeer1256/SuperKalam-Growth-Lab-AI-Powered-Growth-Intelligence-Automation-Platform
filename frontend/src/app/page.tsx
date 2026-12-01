"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Lightbulb,
} from "lucide-react";
import { OverviewData, apiFetch, useApiBaseUrl } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
import {
  AcquisitionTrendChart,
  CHART_THEME,
  ChannelBreakdownChart,
  Sparkline,
} from "@/components/charts/AnalyticsCharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  TooltipInfo,
} from "@/components/ui/primitives";
import {
  DashboardSkeleton,
  ErrorState,
  PageHeader,
} from "@/components/ui/StateBanners";

const PRIMARY_KPI_SPECS = [
  {
    key: "total_visitors",
    title: "Total visitors",
    tooltip: "Total top-of-funnel visitors across all 7 synthetic acquisition channels in the selected period.",
  },
  {
    key: "new_signups",
    title: "New signups",
    tooltip: "Distinct learners completing registration during the selected date window.",
  },
  {
    key: "activation_rate",
    title: "Activation rate",
    tooltip: "Percentage of new signups completing onboarding / first diagnostic study block.",
  },
  {
    key: "mrr",
    title: "Monthly revenue",
    tooltip: "Active synthetic monthly recurring subscription revenue across retained paid learners.",
  },
] as const;

const SECONDARY_GROUPS = [
  {
    group: "Acquisition",
    keys: ["signup_conversion_rate", "cac", "referral_conversion"],
  },
  {
    group: "Engagement",
    keys: ["activated_users", "dau", "mau"],
  },
  {
    group: "Retention",
    keys: ["d1_retention", "d7_retention", "d30_retention", "churn_rate"],
  },
  {
    group: "Revenue",
    keys: ["ltv", "free_to_paid_conversion"],
  },
] as const;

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
  const [showAllMetrics, setShowAllMetrics] = useState(false);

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

  // Compute historical sparklines strictly from returned trends (never fabricated)
  const sparklines = useMemo(() => {
    if (!data?.trends?.length) return {};
    const t = data.trends;
    return {
      total_visitors: t.map((d) => d.visitors),
      new_signups: t.map((d) => d.signups),
      activation_rate: t.map((d) =>
        d.signups > 0 ? Number(((d.activated_users / d.signups) * 100).toFixed(1)) : 0
      ),
      mrr: t.map((d) => d.revenue_inr),
    } as Record<string, number[]>;
  }, [data]);

  // Select highest-priority opportunity calculated from the active period
  const primaryOpportunity = useMemo(() => {
    if (!data) return null;
    const d7 = data.kpis.d7_retention;
    const bottleneck = [...data.funnel_summary.slice(1)].sort(
      (a, b) => b.drop_off_pct - a.drop_off_pct
    )[0];
    const topExp = data.recent_experiments[0];

    if (d7 && d7.delta_pct < 0) {
      return {
        headline: "Improve learner retention",
        observation: `D7 retention is ${d7.value.toFixed(1)}% (${d7.delta_pct.toFixed(1)}% vs prior ${data.period_days}d), and ${bottleneck?.stage || "Funnel"} shows a ${bottleneck?.drop_off_pct.toFixed(1) || "0"}% drop-off.`,
        recommendation: topExp
          ? `Proposed action: Prioritize '${topExp.name}' (ICE ${topExp.ice_score}, status: ${topExp.status}) or review cohort drop-offs.`
          : "Proposed action: Inspect weekly cohort retention curves and daily quiz habits.",
        ctaLabel: "Review Retention & Cohorts",
        ctaHref: "/retention",
        expHref: topExp ? `/experiments/${topExp.id}` : "/experiments",
      };
    }

    return {
      headline: `Address ${bottleneck?.stage || "Activation"} funnel bottleneck`,
      observation: `${bottleneck?.stage || "Activation"} has the steepest stage drop-off at ${bottleneck?.drop_off_pct.toFixed(1) || "0"}% in the last ${data.period_days} days.`,
      recommendation: topExp
        ? `Proposed action: Test '${topExp.name}' (ICE ${topExp.ice_score}, status: ${topExp.status}) to convert more top-of-funnel visitors.`
        : "Proposed action: Model stage-lift impact in the Conversion Simulator.",
      ctaLabel: "Inspect Funnel & Simulator",
      ctaHref: "/funnel",
      expHref: topExp ? `/experiments/${topExp.id}` : "/experiments",
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* 1. Header + Filters + Export */}
      <PageHeader
        title="Growth overview"
        description={
          data
            ? `Synthetic ${data.period_days}-day window (${data.start_date} to ${data.end_date}) compared against prior period (${data.previous_start_date} to ${data.previous_end_date}).`
            : "Understand performance, spot conversion bottlenecks, and prioritize growth experiments."
        }
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPeriodDays(d)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    periodDays === d
                      ? "bg-primary text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
            <a
              href={`${apiBaseUrl}/api/analytics/overview/export?period_days=${periodDays}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-elevated"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
          </>
        }
      />

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => loadData(periodDays)} />}

      {!loading && !error && data && (
        <>
          {/* 2. Actionable Growth Insight Panel Above the Fold */}
          {primaryOpportunity && (
            <Card className="border-primary/25 bg-gradient-to-r from-primary/10 via-surface to-surface">
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
                <div className="flex items-start gap-3 max-w-3xl">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-accent">
                    <Lightbulb className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-accent">
                        Growth Opportunity
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {primaryOpportunity.headline}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      <strong className="font-medium text-foreground">Observed: </strong>
                      {primaryOpportunity.observation}{" "}
                      <strong className="font-medium text-foreground">Recommendation: </strong>
                      {primaryOpportunity.recommendation}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={primaryOpportunity.ctaHref}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-white hover:brightness-110 transition-all"
                  >
                    {primaryOpportunity.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={primaryOpportunity.expHref}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-elevated transition-colors"
                  >
                    View Experiment
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 3. Four Primary KPI Cards with Real Sparklines */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {PRIMARY_KPI_SPECS.map((spec) => {
              const item = data.kpis[spec.key];
              if (!item) return null;
              const isPositive = item.delta_pct >= 0;
              const series = sparklines[spec.key] || [];
              return (
                <Card key={spec.key} className="min-w-0 flex flex-col hover:border-primary/40">
                  <CardContent className="flex flex-1 flex-col justify-between p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground min-w-0">
                        <span className="truncate">{spec.title}</span>
                        <TooltipInfo label={spec.tooltip} />
                      </div>
                      <Badge variant={isPositive ? "success" : "destructive"} className="shrink-0">
                        {isPositive ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {isPositive ? "+" : ""}
                        {item.delta_pct.toFixed(1)}%
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[26px] xl:text-[28px] leading-none font-semibold tracking-tight tabular-nums text-foreground">
                          {formatKpiValue(item.value, item.unit)}
                        </div>
                        <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                          Prior: {formatKpiValue(item.previous_value, item.unit)}
                        </div>
                      </div>
                      <Sparkline
                        values={series}
                        color={isPositive ? CHART_THEME.indigo : CHART_THEME.amber}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* 4. 2/3 Acquisition Trend Chart + 1/3 Channel Breakdown */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="min-w-0 xl:col-span-8">
              <CardHeader className="pb-2">
                <CardTitle>Acquisition &amp; activation trends</CardTitle>
                <CardDescription>
                  Switch metric scales so high visitor volume does not flatten signup and activation curves
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AcquisitionTrendChart trends={data.trends} />
              </CardContent>
            </Card>

            <Card className="min-w-0 xl:col-span-4">
              <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>Acquisition channels</CardTitle>
                  <CardDescription>Compare volume, CVR, and CAC</CardDescription>
                </div>
                <Link
                  href="/acquisition"
                  className="text-xs font-medium text-primary-accent hover:underline shrink-0"
                >
                  Details →
                </Link>
              </CardHeader>
              <CardContent>
                <ChannelBreakdownChart channels={data.channel_breakdown} />
              </CardContent>
            </Card>
          </div>

          {/* 5. AARRR Funnel + Retention Snapshot + Top Proposed Experiments */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle>AARRR funnel</CardTitle>
                  <CardDescription>Stage counts &amp; relative conversion</CardDescription>
                </div>
                <Link href="/funnel" className="text-xs font-medium text-primary-accent hover:underline">
                  Simulate →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.funnel_summary.map((stage) => (
                  <div key={stage.stage} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{stage.stage}</span>
                      <span className="tabular-nums text-muted-foreground">
                        <strong className="font-semibold text-foreground">
                          {formatNumber(stage.users)}
                        </strong>{" "}
                        ({stage.stage_conversion_pct.toFixed(1)}% stage)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-primary-accent transition-all duration-200"
                        style={{ width: `${Math.max(4, stage.overall_conversion_pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle>Retention overview</CardTitle>
                  <CardDescription>Cohort return rates &amp; stickiness</CardDescription>
                </div>
                <Link href="/retention" className="text-xs font-medium text-primary-accent hover:underline">
                  Heatmaps →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { key: "d1_retention", label: "D1" },
                    { key: "d7_retention", label: "D7" },
                    { key: "d30_retention", label: "D30" },
                  ].map((r) => {
                    const m = data.kpis[r.key];
                    if (!m) return null;
                    return (
                      <div key={r.key} className="rounded-lg border border-border bg-elevated/40 p-2.5">
                        <div className="text-[11px] text-muted-foreground">{r.label} Return</div>
                        <div className="mt-1 text-base font-semibold tabular-nums text-foreground">
                          {m.value.toFixed(1)}%
                        </div>
                        <div
                          className={`text-[10px] tabular-nums ${
                            m.delta_pct >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                          }`}
                        >
                          {m.delta_pct >= 0 ? "+" : ""}
                          {m.delta_pct.toFixed(1)}%
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="rounded-lg border border-border bg-elevated/30 p-3 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-medium text-foreground">DAU / MAU Active Base</div>
                    <div className="text-[11px] text-muted-foreground">
                      Churn rate: {data.kpis.churn_rate?.value.toFixed(1)}%
                    </div>
                  </div>
                  <div className="text-right font-semibold tabular-nums text-foreground">
                    {formatNumber(data.kpis.dau?.value || 0)} / {formatNumber(data.kpis.mau?.value || 0)}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0 lg:col-span-2 xl:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle>Priority experiments</CardTitle>
                  <CardDescription>Top ICE backlog items (Proposed only)</CardDescription>
                </div>
                <Link href="/experiments" className="text-xs font-medium text-primary-accent hover:underline">
                  View all 15 →
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.recent_experiments.slice(0, 4).map((exp) => (
                  <Link
                    key={exp.id}
                    href={`/experiments/${exp.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-elevated/30 px-3 py-2 text-xs transition-colors hover:border-primary/40 hover:bg-elevated/70"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">{exp.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {exp.funnel_stage} · {exp.status}
                      </div>
                    </div>
                    <Badge variant="default" className="shrink-0 tabular-nums">
                      ICE {exp.ice_score}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* 6. Expandable Secondary Metrics (All 16 Preserved) */}
          <div className="rounded-xl border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Secondary KPI breakdown
                </h3>
                <p className="text-xs text-muted-foreground">
                  All 16 calculated metrics grouped by Acquisition, Engagement, Retention, and Revenue
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAllMetrics((v) => !v)}
              >
                {showAllMetrics ? "Hide secondary metrics" : "View all metrics"}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    showAllMetrics ? "rotate-180" : ""
                  }`}
                />
              </Button>
            </div>

            {showAllMetrics && (
              <div className="grid grid-cols-1 gap-4 border-t border-border p-5 md:grid-cols-2 lg:grid-cols-4">
                {SECONDARY_GROUPS.map((grp) => (
                  <div key={grp.group} className="space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {grp.group}
                    </div>
                    <div className="space-y-2">
                      {grp.keys.map((k) => {
                        const m = data.kpis[k];
                        if (!m) return null;
                        const inverseGood = k === "cac" || k === "churn_rate";
                        const good = inverseGood ? m.delta_pct <= 0 : m.delta_pct >= 0;
                        return (
                          <div
                            key={k}
                            className="flex items-center justify-between rounded-lg border border-border bg-elevated/35 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate font-medium text-foreground">{m.label}</div>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                Prior: {formatKpiValue(m.previous_value, m.unit)}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-semibold tabular-nums text-foreground">
                                {formatKpiValue(m.value, m.unit)}
                              </div>
                              <div
                                className={`text-[10px] tabular-nums ${
                                  good ? "text-[#34D399]" : "text-[#F87171]"
                                }`}
                              >
                                {m.delta_pct >= 0 ? "+" : ""}
                                {m.delta_pct.toFixed(1)}%
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

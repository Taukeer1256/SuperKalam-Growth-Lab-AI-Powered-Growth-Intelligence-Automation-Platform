"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Download,
  FlaskConical,
  Globe,
  Lightbulb,
  Mail,
  Megaphone,
  Share2,
  Sparkles,
  Users,
  Video,
  Zap,
} from "lucide-react";
import { OverviewData, apiFetch, useApiBaseUrl } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
import {
  AcquisitionTrendChart,
  ActivationRadialProgress,
  CHART_THEME,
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
  PastelIcon,
  PastelTone,
  TooltipInfo,
} from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

const PRIMARY_KPI_SPECS = [
  {
    key: "total_visitors",
    title: "Total visitors",
    tooltip: "Unique learner visits recorded across organic, social, referral, and paid channels.",
    tone: "purple" as PastelTone,
    icon: Users,
    sparkColor: CHART_THEME.purple,
  },
  {
    key: "new_signups",
    title: "New signups",
    tooltip: "Distinct learners completing registration during the selected window.",
    tone: "mint" as PastelTone,
    icon: Sparkles,
    sparkColor: CHART_THEME.mint,
  },
  {
    key: "activation_rate",
    title: "Activation rate",
    tooltip: "Percentage of new signups completing onboarding / first diagnostic study block.",
    tone: "coral" as PastelTone,
    icon: Zap,
    sparkColor: CHART_THEME.coral,
  },
  {
    key: "d7_retention",
    title: "D7 retention",
    tooltip: "Share of eligible learners returning 7 days after signup (computed at cohort level).",
    tone: "cyan" as PastelTone,
    icon: Activity,
    sparkColor: CHART_THEME.cyan,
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
    keys: ["d1_retention", "d30_retention", "churn_rate"],
  },
  {
    group: "Revenue",
    keys: ["mrr", "ltv", "free_to_paid_conversion"],
  },
] as const;

const CHANNEL_STYLE: Record<string, { tone: PastelTone; category: string; icon: React.ComponentType<{ className?: string }> }> = {
  "Organic Search": { tone: "mint", category: "SEO", icon: Globe },
  YouTube: { tone: "coral", category: "Video", icon: Video },
  "Direct Traffic": { tone: "indigo", category: "Direct", icon: Compass },
  Referrals: { tone: "purple", category: "Organic", icon: Share2 },
  Instagram: { tone: "yellow", category: "Social", icon: Megaphone },
  "Paid Campaigns": { tone: "cyan", category: "Paid", icon: Zap },
  Email: { tone: "mint", category: "Lifecycle", icon: Mail },
};

const STAGE_TONES: Record<string, PastelTone> = {
  Acquisition: "purple",
  Activation: "coral",
  Retention: "mint",
  Revenue: "yellow",
  Referral: "cyan",
};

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

  // Sparklines computed strictly from real returned daily trend series (never fabricated)
  const sparklines = useMemo<Record<string, number[]>>(() => {
    if (!data?.trends?.length) return {} as Record<string, number[]>;
    const t = data.trends;
    return {
      total_visitors: t.map((d) => d.visitors),
      new_signups: t.map((d) => d.signups),
      activation_rate: t.map((d) =>
        d.signups > 0 ? Number(((d.activated_users / d.signups) * 100).toFixed(1)) : 0
      ),
    };
  }, [data]);

  const topOpportunity = useMemo(() => {
    if (!data) return null;
    const d7 = data.kpis.d7_retention;
    const bottleneck = [...data.funnel_summary].sort(
      (a, b) => b.drop_off_pct - a.drop_off_pct
    )[0];
    if (d7 && d7.delta_pct < 0) {
      return {
        title: "Improve learner retention",
        summary: `D7 retention dipped ${Math.abs(d7.delta_pct).toFixed(1)}% vs prior period (${d7.value.toFixed(1)}%), and ${bottleneck?.stage || "Referral"} drops ${bottleneck?.drop_off_pct.toFixed(1) || "0"}%.`,
        ctaHref: "/retention",
        ctaLabel: "Review Retention",
      };
    }
    return {
      title: `Prioritize ${bottleneck?.stage || "Activation"} conversion`,
      summary: `${bottleneck?.stage || "Activation"} shows a ${bottleneck?.drop_off_pct.toFixed(1) || "0"}% drop-off across ${data.period_days}d synthetic cohorts.`,
      ctaHref: "/funnel",
      ctaLabel: "Inspect Funnel",
    };
  }, [data]);

  const totalChannelSignups = useMemo(
    () => (data?.channel_breakdown || []).reduce((acc, c) => acc + c.signups, 0),
    [data]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth overview"
        description={
          data
            ? `Monitor, experiment and discover opportunities · Window: ${data.start_date} to ${data.end_date} (Synthetic demo data)`
            : "Monitor, experiment and discover opportunities across acquisition, activation, and cohorts."
        }
        actions={
          <a
            href={`${apiBaseUrl}/api/analytics/overview/export?period_days=${periodDays}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-foreground shadow-soft transition-colors hover:bg-elevated"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        }
      />

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => loadData(periodDays)} />}

      {!loading && !error && data && (
        <>
          {/* 1. Four Primary Fintech-Styled KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {PRIMARY_KPI_SPECS.map((spec) => {
              const item = data.kpis[spec.key];
              if (!item) return null;
              const Icon = spec.icon;
              const isPositive = item.delta_pct >= 0;
              const series = sparklines[spec.key] || [];
              return (
                <Card
                  key={spec.key}
                  className="min-w-0 flex flex-col hover:shadow-soft-hover hover:-translate-y-0.5"
                >
                  <CardContent className="flex flex-1 flex-col justify-between p-5">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <PastelIcon tone={spec.tone} size="sm" className="h-7 w-7 rounded-lg">
                          <Icon className="h-3.5 w-3.5" />
                        </PastelIcon>
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
                            {spec.title}
                          </span>
                          <TooltipInfo label={spec.tooltip} />
                        </div>
                      </div>
                      <Badge variant={isPositive ? "success" : "coral"} className="shrink-0 px-2 py-0.5 text-[10.5px] tabular-nums">
                        {isPositive ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {isPositive ? "+" : ""}
                        {item.delta_pct.toFixed(1)}%
                      </Badge>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[28px] xl:text-[32px] leading-none font-semibold tracking-tight tabular-nums text-foreground">
                          {formatKpiValue(item.value, item.unit)}
                        </div>
                        <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                          Prior: {formatKpiValue(item.previous_value, item.unit)}
                        </div>
                      </div>
                      {series.length > 1 ? (
                        <Sparkline values={series} color={spec.sparkColor} />
                      ) : (
                        <span className="rounded-lg bg-elevated px-2 py-1 text-[10px] font-medium text-muted-foreground">
                          Cohort avg
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* 2. Main Growth Performance Chart + Actionable Opportunity Strip */}
          <Card className="min-w-0">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-2">
              <div>
                <CardTitle className="text-[18px] font-semibold">Growth performance</CardTitle>
                <CardDescription>
                  Daily progression across the selected window — toggle scales so traffic doesn&apos;t flatten signups
                </CardDescription>
              </div>
              {topOpportunity && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-pastel-purple px-3.5 py-2 text-xs">
                  <Lightbulb className="h-3.5 w-3.5 text-primary-accent shrink-0" />
                  <span className="font-medium text-foreground">{topOpportunity.title}:</span>
                  <span className="hidden sm:inline text-muted-foreground">
                    {topOpportunity.summary}
                  </span>
                  <Link
                    href={topOpportunity.ctaHref}
                    className="inline-flex items-center gap-1 font-semibold text-primary-accent hover:underline"
                  >
                    {topOpportunity.ctaLabel} <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </CardHeader>
            <CardContent className="pt-2">
              <AcquisitionTrendChart
                trends={data.trends}
                periodDays={periodDays}
                onPeriodChange={setPeriodDays}
              />
            </CardContent>
          </Card>

          {/* 3. Lower 3-Column Bento Inspired by Wallets / Mining Status / Speed */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {/* Column 1: Acquisition Channels (Compact Pastel Icon List) */}
            <Card className="min-w-0 flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-[16px] font-semibold">Top channels</CardTitle>
                  <CardDescription>Signups, CVR &amp; relative channel share</CardDescription>
                </div>
                <Link
                  href="/acquisition"
                  className="text-xs font-semibold text-primary-accent hover:underline"
                >
                  View all →
                </Link>
              </CardHeader>
              <CardContent className="flex-1 divide-y divide-border/80 pt-1">
                {data.channel_breakdown.slice(0, 5).map((ch) => {
                  const style = CHANNEL_STYLE[ch.channel_name] || {
                    tone: "indigo" as PastelTone,
                    category: "Channel",
                    icon: Globe,
                  };
                  const Icon = style.icon;
                  const sharePct =
                    totalChannelSignups > 0
                      ? ((ch.signups / totalChannelSignups) * 100).toFixed(0)
                      : "0";
                  return (
                    <div
                      key={ch.channel_name}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PastelIcon tone={style.tone} size="md">
                          <Icon className="h-4 w-4" />
                        </PastelIcon>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-foreground">
                            {ch.channel_name}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{style.category}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-[13px] font-semibold text-foreground">
                          {formatNumber(ch.signups)}{" "}
                          <span className="text-[11px] font-normal text-muted-foreground">
                            ({sharePct}%)
                          </span>
                        </div>
                        <div className="text-[11px] text-success font-medium">
                          {ch.conversion_rate_pct.toFixed(1)}% CVR
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Column 2: Growth Experiments (Compact List with Funnel Icons & ICE) */}
            <Card className="min-w-0 flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-[16px] font-semibold">Growth experiments</CardTitle>
                  <CardDescription>Prioritized backlog (All items Proposed)</CardDescription>
                </div>
                <Link
                  href="/experiments"
                  className="text-xs font-semibold text-primary-accent hover:underline"
                >
                  View all 15 →
                </Link>
              </CardHeader>
              <CardContent className="flex-1 divide-y divide-border/80 pt-1">
                {data.recent_experiments.slice(0, 5).map((exp) => {
                  const tone = STAGE_TONES[exp.funnel_stage] || "indigo";
                  return (
                    <Link
                      key={exp.id}
                      href={`/experiments/${exp.id}`}
                      className="group flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition-colors hover:opacity-85"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PastelIcon tone={tone} size="md">
                          <FlaskConical className="h-4 w-4" />
                        </PastelIcon>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-foreground group-hover:text-primary-accent">
                            {exp.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {exp.funnel_stage} · {exp.status}
                          </div>
                        </div>
                      </div>
                      <Badge variant="default" className="shrink-0 font-mono tabular-nums">
                        ICE {exp.ice_score}
                      </Badge>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>

            {/* Column 3: Conversion & Retention (Meaningful Radial Progress + Funnel Breakdown) */}
            <Card className="min-w-0 flex flex-col lg:col-span-2 xl:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between pb-1">
                <div>
                  <CardTitle className="text-[16px] font-semibold">
                    Conversion &amp; retention
                  </CardTitle>
                  <CardDescription>Activation health &amp; AARRR drop-offs</CardDescription>
                </div>
                <Link
                  href="/funnel"
                  className="text-xs font-semibold text-primary-accent hover:underline"
                >
                  Simulator →
                </Link>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between space-y-4 pt-2">
                <div className="rounded-xl bg-elevated py-3 px-2">
                  <ActivationRadialProgress
                    valuePct={data.kpis.activation_rate?.value || 0}
                    label="Activation rate"
                    sublabel={`${formatNumber(data.kpis.activated_users?.value || 0)} activated of ${formatNumber(data.kpis.new_signups?.value || 0)} signups`}
                  />
                </div>

                <div className="space-y-2">
                  {data.funnel_summary.slice(0, 4).map((stage) => (
                    <div key={stage.stage} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{stage.stage}</span>
                        <span className="tabular-nums text-muted-foreground">
                          <strong className="font-semibold text-foreground">
                            {formatNumber(stage.users)}
                          </strong>{" "}
                          ({stage.stage_conversion_pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-200"
                          style={{ width: `${Math.max(4, stage.overall_conversion_pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 4. Expandable All 16 Metrics Section */}
          <div className="rounded-2xl border border-border/90 bg-surface shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <h3 className="text-[15px] font-semibold text-foreground">
                  Secondary KPI breakdown
                </h3>
                <p className="text-xs text-muted-foreground">
                  Expand to inspect all 16 dynamically computed metrics across Acquisition, Engagement, Retention, and Revenue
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
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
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
                            className="flex items-center justify-between rounded-xl border border-border bg-elevated/70 px-3 py-2.5 text-xs"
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
                                className={`text-[10px] font-medium tabular-nums ${
                                  good ? "text-success" : "text-destructive"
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

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Calculator, Info, Sparkles } from "lucide-react";
import { FunnelStage, apiFetch } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
import { CHART_THEME, TOOLTIP_STYLE } from "@/components/charts/AnalyticsCharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

interface FunnelData {
  is_synthetic_data: boolean;
  data_disclaimer: string;
  period_days: number;
  start_date: string;
  end_date: string;
  stages: FunnelStage[];
  largest_bottleneck: {
    stage: string;
    drop_off_pct: number;
    stage_conversion_pct: number;
    users_remaining: number;
    recommended_focus: string;
  };
}

interface SimResult {
  is_projection: boolean;
  projection_label: string;
  baseline_stages: Record<string, number>;
  projected_stages: Record<string, number>;
  baseline_mrr_inr: number;
  projected_mrr_inr: number;
  incremental_mrr_inr: number;
  incremental_arr_inr: number;
  incremental_paid_users: number;
  summary: string;
}

const STAGE_DENOMINATOR_LABELS: Record<string, string> = {
  Acquisition: "Signups / Total Visitors",
  Activation: "Activated / Signups (Acquisition)",
  Retention: "Retained (D7 proxy) / Activated",
  Revenue: "Paid Conversions / Retained",
  Referral: "Referrals / Activated Users",
};

export default function FunnelPage() {
  const [periodDays, setPeriodDays] = useState(30);
  const [data, setData] = useState<FunnelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Simulator controls
  const [traffic, setTraffic] = useState(25000);
  const [signupRate, setSignupRate] = useState(7.5);
  const [activationRate, setActivationRate] = useState(58.0);
  const [retentionRate, setRetentionRate] = useState(42.0);
  const [paidRate, setPaidRate] = useState(14.0);
  const [arpu, setArpu] = useState(1199);
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<FunnelData>(`/api/analytics/funnel?period_days=${days}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load funnel");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(periodDays);
  }, [periodDays, load]);

  const runSimulation = useCallback(async () => {
    setSimLoading(true);
    try {
      const res = await apiFetch<SimResult>(`/api/analytics/simulate?period_days=${periodDays}`, {
        method: "POST",
        body: JSON.stringify({
          traffic,
          signup_rate_pct: signupRate,
          activation_rate_pct: activationRate,
          retention_rate_pct: retentionRate,
          paid_conversion_rate_pct: paidRate,
          avg_subscription_value_inr: arpu,
          referral_rate_pct: 8.0,
        }),
      });
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  }, [traffic, signupRate, activationRate, retentionRate, paidRate, arpu, periodDays]);

  useEffect(() => {
    runSimulation();
  }, [runSimulation]);

  // Verify backend denominator consistency transparently without silently altering backend outputs
  const denominatorAuditFlags = React.useMemo(() => {
    if (!data) return [];
    const flags: string[] = [];
    const acq = data.stages.find((s) => s.stage === "Acquisition")?.users || 0;
    const act = data.stages.find((s) => s.stage === "Activation")?.users || 0;
    const ret = data.stages.find((s) => s.stage === "Retention")?.users || 0;
    const rev = data.stages.find((s) => s.stage === "Revenue")?.users || 0;
    const ref = data.stages.find((s) => s.stage === "Referral")?.users || 0;

    if (act > 0 && ref > 0) {
      const refOverAct = ((ref / act) * 100).toFixed(1);
      const refOverAcq = acq > 0 ? ((ref / acq) * 100).toFixed(1) : "0";
      flags.push(
        `Referral stage conversion (${refOverAct}%) uses Activated Users (${formatNumber(act)}) as its denominator (${formatNumber(ref)} / ${formatNumber(act)}), matching the Referral Conversion KPI—whereas relative to Acquisition Signups (${formatNumber(acq)}), Referral yield is ${refOverAcq}%.`
      );
    }
    if (ret > 0 && rev >= ret) {
      flags.push(
        `Revenue (${formatNumber(rev)}) equals or exceeds the Retained D7 proxy (${formatNumber(ret)}) on this window, so backend Revenue stage conversion clamps at 100.0% while relative to Signups it is ${acq > 0 ? ((rev / acq) * 100).toFixed(1) : "0"}%.`
      );
    }
    return flags;
  }, [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conversion funnel & simulator"
        description="Analyze AARRR stage counts, conversion denominators, and model hypothetical stage-lift projections."
        actions={
          <div className="inline-flex rounded-full border border-border bg-surface p-1 shadow-soft">
            {[7, 30, 90].map((d) => (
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
          <Card className="border-yellow/40 bg-pastel-yellow">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-[#9B6E09] dark:text-[#F8CD59] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    Largest Funnel Bottleneck: {data.largest_bottleneck.stage} (
                    {data.largest_bottleneck.drop_off_pct.toFixed(1)}% drop-off)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Recommended Focus: {data.largest_bottleneck.recommended_focus}
                  </div>
                </div>
              </div>
              <Badge variant="warning">Bottleneck Alert</Badge>
            </CardContent>
          </Card>

          {/* 5 Funnel Stage Cards with Explicit Denominators */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
            {data.stages.map((st, idx) => (
              <Card key={st.stage} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle>{st.stage}</CardTitle>
                    <Badge variant={st.delta_pct >= 0 ? "success" : "destructive"}>
                      {st.delta_pct >= 0 ? "+" : ""}
                      {st.delta_pct.toFixed(1)}%
                    </Badge>
                  </div>
                  <CardDescription>
                    Denominator: {STAGE_DENOMINATOR_LABELS[st.stage] || "Prior Stage"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="text-2xl font-semibold tabular-nums">
                    {formatNumber(st.users)}
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-border bg-elevated/40 p-2.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stage-to-stage:</span>
                      <span className="font-semibold tabular-nums text-success">
                        {st.stage_conversion_pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Rel. to Signups:</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {idx === 0 ? "100.0%" : `${st.overall_conversion_pct.toFixed(1)}%`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Drop-off:</span>
                      <span className="font-semibold tabular-nums text-destructive">
                        {st.drop_off_pct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <ul className="space-y-1 text-[11px] text-muted-foreground">
                    {st.proposed_improvements.slice(0, 2).map((imp, i) => (
                      <li key={i}>• {imp}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Transparent Denominator Verification Card */}
          {denominatorAuditFlags.length > 0 && (
            <Card className="border-border bg-pastel-purple">
              <CardContent className="p-4 text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Info className="h-4 w-4 text-primary-accent" />
                  Funnel Denominator Transparency Check
                </div>
                {denominatorAuditFlags.map((flag, i) => (
                  <p key={i} className="text-muted-foreground leading-relaxed">
                    • {flag}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-start">
            <Card>
              <CardHeader>
                <CardTitle>Stage users vs previous period</CardTitle>
                <CardDescription>Synthetic period-over-period AARRR comparison</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stages} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis
                      dataKey="stage"
                      tick={{ fontSize: 11, fill: "var(--text-primary)" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar
                      dataKey="users"
                      name="Current Period"
                      fill={CHART_THEME.indigoSolid}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="previous_users"
                      name="Previous Period"
                      fill="#52525B"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Conversion Simulator */}
            <Card className="border-primary/35">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Calculator className="h-4 w-4 text-primary-accent" /> Conversion Impact Simulator
                  </CardTitle>
                  <Badge variant="default">PROJECTION ONLY</Badge>
                </div>
                <CardDescription>
                  Adjust stage rates to project user &amp; MRR impact. Projections are synthetic, not actuals.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
                  <div>
                    <label className="font-medium">Monthly Traffic</label>
                    <Input type="number" value={traffic} onChange={(e) => setTraffic(Number(e.target.value) || 100)} className="mt-1 tabular-nums" />
                  </div>
                  <div>
                    <label className="font-medium">Signup Rate (%)</label>
                    <Input type="number" step="0.5" value={signupRate} onChange={(e) => setSignupRate(Number(e.target.value) || 1)} className="mt-1 tabular-nums" />
                  </div>
                  <div>
                    <label className="font-medium">Activation Rate (%)</label>
                    <Input type="number" step="1" value={activationRate} onChange={(e) => setActivationRate(Number(e.target.value) || 1)} className="mt-1 tabular-nums" />
                  </div>
                  <div>
                    <label className="font-medium">Retention Rate (%)</label>
                    <Input type="number" step="1" value={retentionRate} onChange={(e) => setRetentionRate(Number(e.target.value) || 1)} className="mt-1 tabular-nums" />
                  </div>
                  <div>
                    <label className="font-medium">Paid Conv. (%)</label>
                    <Input type="number" step="0.5" value={paidRate} onChange={(e) => setPaidRate(Number(e.target.value) || 1)} className="mt-1 tabular-nums" />
                  </div>
                  <div>
                    <label className="font-medium">Avg Sub (INR)</label>
                    <Input type="number" step="50" value={arpu} onChange={(e) => setArpu(Number(e.target.value) || 100)} className="mt-1 tabular-nums" />
                  </div>
                </div>

                <Button onClick={runSimulation} disabled={simLoading} size="sm">
                  <Sparkles className="h-3.5 w-3.5" /> {simLoading ? "Simulating..." : "Recalculate Projection"}
                </Button>

                {simResult && (
                  <div className="rounded-2xl border border-border bg-elevated p-4 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9B6E09] dark:text-[#F8CD59]">
                      {simResult.projection_label}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl border border-border bg-surface p-2.5 shadow-soft">
                        <div className="text-muted-foreground">Projected Paid</div>
                        <div className="text-base font-semibold tabular-nums">
                          {formatNumber(simResult.projected_stages.Paid)}
                        </div>
                        <div
                          className={`text-[10px] font-medium tabular-nums ${
                            simResult.incremental_paid_users >= 0 ? "text-success" : "text-destructive"
                          }`}
                        >
                          {simResult.incremental_paid_users >= 0 ? "+" : ""}
                          {simResult.incremental_paid_users} vs baseline
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-2.5 shadow-soft">
                        <div className="text-muted-foreground">Projected MRR</div>
                        <div className="text-base font-semibold tabular-nums">
                          {formatINR(simResult.projected_mrr_inr)}
                        </div>
                        <div
                          className={`text-[10px] font-medium tabular-nums ${
                            simResult.incremental_mrr_inr >= 0 ? "text-success" : "text-destructive"
                          }`}
                        >
                          {simResult.incremental_mrr_inr >= 0 ? "+" : ""}
                          {formatINR(simResult.incremental_mrr_inr)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-surface p-2.5">
                        <div className="text-muted-foreground">ARR Delta</div>
                        <div className="text-base font-semibold tabular-nums">
                          {formatINR(simResult.incremental_arr_inr)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">Annualized projection</div>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{simResult.summary}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

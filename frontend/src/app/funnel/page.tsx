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
import { AlertTriangle, Calculator, Sparkles } from "lucide-react";
import { FunnelStage, apiFetch } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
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
import { DashboardSkeleton, ErrorState, SyntheticDataBanner } from "@/components/ui/StateBanners";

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

  return (
    <div className="space-y-6">
      <SyntheticDataBanner
        title="AARRR Growth Funnel & Simulator"
        subtitle="Funnel counts come from the synthetic SQLite dataset. All simulator outputs are hypothetical projections, not verified results."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">AARRR Conversion Funnel</h2>
          <p className="text-xs text-muted-foreground">
            Analyze Acquisition, Activation, Retention, Revenue, and Referral drop-offs and model hypothetical lift.
          </p>
        </div>
        <div className="flex gap-2">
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
        </div>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => load(periodDays)} />}

      {!loading && !error && data && (
        <>
          <Card className="border-amber-500/40 bg-amber-500/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    Largest Funnel Bottleneck: {data.largest_bottleneck.stage} ({data.largest_bottleneck.drop_off_pct.toFixed(1)}% drop-off)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Recommended Focus: {data.largest_bottleneck.recommended_focus}
                  </div>
                </div>
              </div>
              <Badge variant="warning">Bottleneck Alert</Badge>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            {data.stages.map((st) => (
              <Card key={st.stage} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle>{st.stage}</CardTitle>
                    <Badge variant={st.delta_pct >= 0 ? "success" : "destructive"}>
                      {st.delta_pct >= 0 ? "+" : ""}
                      {st.delta_pct.toFixed(1)}%
                    </Badge>
                  </div>
                  <CardDescription>Prior: {formatNumber(st.previous_users)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-2xl font-bold">{formatNumber(st.users)}</div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stage Conv:</span>
                      <span className="font-semibold text-emerald-500">{st.stage_conversion_pct.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Drop-off:</span>
                      <span className="font-semibold text-rose-500">{st.drop_off_pct.toFixed(1)}%</span>
                    </div>
                  </div>
                  <ul className="space-y-1 border-t pt-2 text-[11px] text-muted-foreground">
                    {st.proposed_improvements.slice(0, 2).map((imp, idx) => (
                      <li key={idx}>• {imp}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Stage Users vs Previous Period</CardTitle>
                <CardDescription>Synthetic period-over-period AARRR comparison</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stages}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="users" name="Current Period" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="previous_users" name="Previous Period" fill="#94a3b8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Conversion Simulator */}
            <Card className="border-primary/40">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Calculator className="h-4 w-4 text-primary" /> Conversion Impact Simulator
                  </CardTitle>
                  <Badge variant="default">PROJECTION ONLY</Badge>
                </div>
                <CardDescription>
                  Adjust stage assumptions to model potential user &amp; MRR impact. Results are projections, not actual metrics.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-medium">Monthly Traffic</label>
                    <Input type="number" value={traffic} onChange={(e) => setTraffic(Number(e.target.value) || 100)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium">Signup Rate (%)</label>
                    <Input type="number" step="0.5" value={signupRate} onChange={(e) => setSignupRate(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium">Activation Rate (%)</label>
                    <Input type="number" step="1" value={activationRate} onChange={(e) => setActivationRate(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium">Retention Rate (%)</label>
                    <Input type="number" step="1" value={retentionRate} onChange={(e) => setRetentionRate(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium">Paid Conv. (%)</label>
                    <Input type="number" step="0.5" value={paidRate} onChange={(e) => setPaidRate(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium">Avg Sub Value (INR)</label>
                    <Input type="number" step="50" value={arpu} onChange={(e) => setArpu(Number(e.target.value) || 100)} className="mt-1" />
                  </div>
                </div>

                <Button onClick={runSimulation} disabled={simLoading} size="sm">
                  <Sparkles className="h-3.5 w-3.5" /> {simLoading ? "Simulating..." : "Recalculate Projection"}
                </Button>

                {simResult && (
                  <div className="rounded-xl border bg-muted/40 p-3.5 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                      {simResult.projection_label}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-card p-2.5 border">
                        <div className="text-muted-foreground">Projected Paid</div>
                        <div className="text-base font-bold">{formatNumber(simResult.projected_stages.Paid)}</div>
                        <div className="text-[10px] text-emerald-500">
                          {simResult.incremental_paid_users >= 0 ? "+" : ""}
                          {simResult.incremental_paid_users} vs baseline
                        </div>
                      </div>
                      <div className="rounded-lg bg-card p-2.5 border">
                        <div className="text-muted-foreground">Projected MRR</div>
                        <div className="text-base font-bold">{formatINR(simResult.projected_mrr_inr)}</div>
                        <div className="text-[10px] text-emerald-500">
                          {simResult.incremental_mrr_inr >= 0 ? "+" : ""}
                          {formatINR(simResult.incremental_mrr_inr)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-card p-2.5 border">
                        <div className="text-muted-foreground">ARR Delta</div>
                        <div className="text-base font-bold">{formatINR(simResult.incremental_arr_inr)}</div>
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

"use client";

import React, { useCallback, useEffect, useState } from "react";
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
import { IndianRupee, Layers, TrendingUp, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { CHART_THEME, TOOLTIP_STYLE } from "@/components/charts/AnalyticsCharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, PastelIcon } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

interface RevenueData {
  is_synthetic_data: boolean;
  data_disclaimer: string;
  period_days: number;
  mrr_inr: number;
  arr_inr: number;
  arpu_inr: number;
  cac_inr: number;
  ltv_inr: number;
  ltv_cac_ratio: number;
  payback_months: number;
  free_to_paid_pct: number;
  churn_rate_pct: number;
  daily_revenue: Array<{
    date: string;
    new_revenue_inr: number;
    spend_inr: number;
    cumulative_new_revenue_inr: number;
  }>;
  channel_unit_economics: Array<{
    channel: string;
    spend_inr: number;
    revenue_inr: number;
    cac_inr: number;
    ltv_cac_ratio: number;
    paid_conversions: number;
  }>;
}

export default function GrowthAnalyticsPage() {
  const [periodDays, setPeriodDays] = useState(30);
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RevenueData>(`/api/analytics/revenue?period_days=${days}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load growth unit economics");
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
        title="Growth analytics & unit economics"
        description="Evaluate monetization efficiency, CAC payback horizon, and channel LTV:CAC sustainability across synthetic cohorts."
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">Active Synthetic MRR</span>
                  <PastelIcon tone="purple" size="sm">
                    <IndianRupee className="h-4 w-4" />
                  </PastelIcon>
                </div>
                <div className="mt-2.5 text-[28px] leading-none font-semibold tabular-nums">
                  {formatINR(data.mrr_inr)}
                </div>
                <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                  Run-rate ARR: {formatINR(data.arr_inr)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">LTV : CAC Ratio</span>
                  <PastelIcon tone="mint" size="sm">
                    <TrendingUp className="h-4 w-4" />
                  </PastelIcon>
                </div>
                <div className="mt-2.5 text-[28px] leading-none font-semibold tabular-nums">
                  {data.ltv_cac_ratio.toFixed(1)}x
                </div>
                <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                  LTV {formatINR(data.ltv_inr)} vs CAC {formatINR(data.cac_inr)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">Free-to-Paid Conversion</span>
                  <PastelIcon tone="coral" size="sm">
                    <Users className="h-4 w-4" />
                  </PastelIcon>
                </div>
                <div className="mt-2.5 text-[28px] leading-none font-semibold tabular-nums">
                  {data.free_to_paid_pct.toFixed(2)}%
                </div>
                <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                  ARPU: {formatINR(data.arpu_inr)}/mo
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">CAC Payback &amp; Churn</span>
                  <PastelIcon tone="cyan" size="sm">
                    <Layers className="h-4 w-4" />
                  </PastelIcon>
                </div>
                <div className="mt-2.5 text-[28px] leading-none font-semibold tabular-nums">
                  {data.payback_months.toFixed(1)} mo
                </div>
                <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                  Cohort churn rate: {data.churn_rate_pct.toFixed(1)}%
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily new revenue vs campaign spend</CardTitle>
                <CardDescription>Synthetic INR revenue added vs daily acquisition spend</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.daily_revenue} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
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
                    <Area
                      type="monotone"
                      dataKey="new_revenue_inr"
                      name="New Revenue (INR)"
                      stroke={CHART_THEME.emerald}
                      fill={CHART_THEME.emerald}
                      fillOpacity={0.18}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="spend_inr"
                      name="Spend (INR)"
                      stroke={CHART_THEME.rose}
                      fill={CHART_THEME.rose}
                      fillOpacity={0.14}
                      strokeWidth={1.8}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue vs spend by channel</CardTitle>
                <CardDescription>Illustrative synthetic channel economics</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.channel_unit_economics} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis
                      dataKey="channel"
                      tick={{ fontSize: 10, fill: CHART_THEME.axisText }}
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
                      dataKey="revenue_inr"
                      name="Attributed Revenue (INR)"
                      fill={CHART_THEME.emerald}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="spend_inr"
                      name="Spend (INR)"
                      fill={CHART_THEME.rose}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

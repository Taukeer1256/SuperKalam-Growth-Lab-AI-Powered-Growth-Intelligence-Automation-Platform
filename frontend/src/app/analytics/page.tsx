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
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, SyntheticDataBanner } from "@/components/ui/StateBanners";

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
      <SyntheticDataBanner
        title="Unit Economics & Revenue Analytics (Synthetic Demo)"
        subtitle="MRR, ARR, LTV:CAC, Payback Months, and channel efficiency derived from synthetic paid learner cohorts."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Growth Analytics &amp; Unit Economics</h2>
          <p className="text-xs text-muted-foreground">
            Evaluate monetization efficiency, payback horizon, and channel LTV:CAC sustainability.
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Active Synthetic MRR</span>
                  <IndianRupee className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-bold">{formatINR(data.mrr_inr)}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Run-rate ARR: {formatINR(data.arr_inr)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>LTV : CAC Ratio</span>
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-2xl font-bold">{data.ltv_cac_ratio.toFixed(1)}x</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  LTV {formatINR(data.ltv_inr)} vs CAC {formatINR(data.cac_inr)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Free-to-Paid Conversion</span>
                  <Users className="h-4 w-4 text-amber-500" />
                </div>
                <div className="mt-2 text-2xl font-bold">{data.free_to_paid_pct.toFixed(2)}%</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  ARPU: {formatINR(data.arpu_inr)}/mo
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>CAC Payback &amp; Churn</span>
                  <Layers className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-2xl font-bold">{data.payback_months.toFixed(1)} mo</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Cohort churn rate: {data.churn_rate_pct.toFixed(1)}%
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily New Subscription Revenue vs Campaign Spend</CardTitle>
                <CardDescription>Synthetic INR revenue added vs daily acquisition spend</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.daily_revenue}>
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
                      dataKey="new_revenue_inr"
                      name="New Revenue (INR)"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="spend_inr"
                      name="Spend (INR)"
                      stroke="#f43f5e"
                      fill="#f43f5e"
                      fillOpacity={0.14}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue vs Spend by Channel</CardTitle>
                <CardDescription>Illustrative synthetic channel economics</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.channel_unit_economics}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="channel" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="revenue_inr" name="Attributed Revenue (INR)" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="spend_inr" name="Spend (INR)" fill="#ef4444" radius={[4, 4, 0, 0]} isAnimationActive={false} />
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

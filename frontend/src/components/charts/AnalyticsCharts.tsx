"use client";

import React, { useMemo, useState } from "react";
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
import { ChannelBreakdown } from "@/lib/api";
import { formatINR, formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const CHART_THEME = {
  indigo: "#818CF8",
  indigoSolid: "#6366F1",
  emerald: "#34D399",
  amber: "#FBBF24",
  rose: "#F87171",
  axisText: "#A1A1AA",
  gridStroke: "var(--border-subtle)",
};

export const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "var(--bg-elevated)",
  borderColor: "var(--border-subtle)",
  borderRadius: "0.5rem",
  fontSize: "12px",
  color: "var(--text-primary)",
  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.35)",
};

export function Sparkline({
  values,
  color = CHART_THEME.indigo,
}: {
  values: number[];
  color?: string;
}) {
  const data = useMemo(
    () => values.map((v, idx) => ({ idx, value: v })),
    [values]
  );
  if (data.length < 2) return null;

  return (
    <div className="h-9 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.8}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface TrendPoint {
  date: string;
  visitors: number;
  signups: number;
  activated_users: number;
  dau: number;
  paid_conversions: number;
  referrals: number;
  spend_inr: number;
  revenue_inr: number;
}

export function AcquisitionTrendChart({ trends }: { trends: TrendPoint[] }) {
  const [mode, setMode] = useState<"activation" | "dual" | "visitors">("activation");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          {mode !== "visitors" && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#818CF8]" /> Signups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Activated
              </span>
            </>
          )}
          {mode !== "activation" && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" /> Visitors
              {mode === "dual" && " (Left axis)"}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Trend chart metric scale"
          className="inline-flex rounded-lg border border-border bg-elevated/60 p-0.5 text-[11px]"
        >
          {(
            [
              { id: "activation", label: "Signups & Activated" },
              { id: "dual", label: "Dual Scale" },
              { id: "visitors", label: "Visitors" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                mode === tab.id
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "dual" ? (
            <LineChart data={trends} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.5} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
                minTickGap={24}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: CHART_THEME.amber }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: CHART_THEME.indigo }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="visitors"
                name="Visitors (Left)"
                stroke={CHART_THEME.amber}
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="signups"
                name="Signups (Right)"
                stroke={CHART_THEME.indigo}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="activated_users"
                name="Activated (Right)"
                stroke={CHART_THEME.emerald}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          ) : mode === "visitors" ? (
            <AreaChart data={trends} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.5} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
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
                dataKey="visitors"
                name="Visitors"
                stroke={CHART_THEME.amber}
                fill={CHART_THEME.amber}
                fillOpacity={0.14}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          ) : (
            <AreaChart data={trends} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.5} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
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
                dataKey="signups"
                name="Signups"
                stroke={CHART_THEME.indigo}
                fill={CHART_THEME.indigo}
                fillOpacity={0.18}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="activated_users"
                name="Activated"
                stroke={CHART_THEME.emerald}
                fill={CHART_THEME.emerald}
                fillOpacity={0.16}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

type ChannelMetricKey = "signups" | "activated_users" | "conversion_rate_pct" | "cac_inr";

export function ChannelBreakdownChart({ channels }: { channels: ChannelBreakdown[] }) {
  const [metric, setMetric] = useState<ChannelMetricKey>("signups");

  const sorted = useMemo(() => {
    return [...channels].sort((a, b) => Number(b[metric]) - Number(a[metric]));
  }, [channels, metric]);

  const metricLabel: Record<ChannelMetricKey, string> = {
    signups: "Signups",
    activated_users: "Activated",
    conversion_rate_pct: "Signup CVR %",
    cac_inr: "CAC (INR)",
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-elevated/60 p-0.5 text-[11px]">
        {(Object.keys(metricLabel) as ChannelMetricKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setMetric(key)}
            className={cn(
              "flex-1 rounded-md px-2 py-1 font-medium transition-colors whitespace-nowrap",
              metric === key
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {metricLabel[key]}
          </button>
        ))}
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sorted} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) =>
                metric === "conversion_rate_pct"
                  ? `${v}%`
                  : metric === "cac_inr"
                  ? `₹${v}`
                  : formatNumber(v)
              }
            />
            <YAxis
              dataKey="channel_name"
              type="category"
              width={98}
              tick={{ fontSize: 11, fill: "var(--text-primary)" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value: number) => {
                if (metric === "conversion_rate_pct") return [`${value.toFixed(2)}%`, "Signup CVR"];
                if (metric === "cac_inr") return [formatINR(value), "Blended CAC"];
                return [formatNumber(value), metricLabel[metric]];
              }}
            />
            <Bar
              dataKey={metric}
              name={metricLabel[metric]}
              fill={
                metric === "cac_inr"
                  ? CHART_THEME.amber
                  : metric === "activated_users"
                  ? CHART_THEME.emerald
                  : CHART_THEME.indigoSolid
              }
              radius={[0, 4, 4, 0]}
              barSize={16}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ConfidenceIntervalChart({
  ciLow,
  ciHigh,
  pointEstimate,
  confidenceLevel,
}: {
  ciLow: number;
  ciHigh: number;
  pointEstimate: number;
  confidenceLevel: number;
}) {
  const minDomain = Math.min(-0.5, ciLow - Math.max(0.5, Math.abs(ciHigh - ciLow) * 0.25));
  const maxDomain = Math.max(0.5, ciHigh + Math.max(0.5, Math.abs(ciHigh - ciLow) * 0.25));
  const span = Math.max(0.1, maxDomain - minDomain);

  const toPct = (val: number) => Math.max(0, Math.min(100, ((val - minDomain) / span) * 100));
  const zeroPos = toPct(0);
  const lowPos = toPct(ciLow);
  const highPos = toPct(ciHigh);
  const pointPos = toPct(pointEstimate);
  const crossesZero = ciLow <= 0 && ciHigh >= 0;

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-elevated/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">
          {confidenceLevel}% Confidence Interval (Difference in Conversion Rate)
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          [{ciLow >= 0 ? "+" : ""}
          {ciLow.toFixed(2)}pp, {ciHigh >= 0 ? "+" : ""}
          {ciHigh.toFixed(2)}pp]
        </span>
      </div>

      <div className="relative h-12 select-none pt-3">
        {/* Track */}
        <div className="relative h-2 w-full rounded-full bg-border/60">
          {/* CI Range Bar */}
          <div
            className={cn(
              "absolute top-0 h-2 rounded-full",
              crossesZero ? "bg-[#FBBF24]/70" : pointEstimate > 0 ? "bg-[#34D399]/75" : "bg-[#F87171]/75"
            )}
            style={{ left: `${lowPos}%`, width: `${Math.max(1.5, highPos - lowPos)}%` }}
          />
          {/* Zero-effect reference line */}
          <div
            className="absolute -top-2.5 -bottom-2.5 w-[2px] bg-foreground/70"
            style={{ left: `${zeroPos}%` }}
            title="Zero effect (0.00pp)"
          />
          {/* Point estimate dot */}
          <div
            className="absolute -top-1 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-surface bg-primary-accent shadow"
            style={{ left: `${pointPos}%` }}
            title={`Observed lift: ${pointEstimate >= 0 ? "+" : ""}${pointEstimate.toFixed(2)}pp`}
          />
        </div>

        {/* Axis labels anchored to exact positions */}
        <div className="relative mt-2.5 h-4 font-mono text-[10px] tabular-nums text-muted-foreground">
          <span className="absolute left-0">{minDomain.toFixed(1)}pp</span>
          <span
            className="absolute -translate-x-1/2 font-semibold text-foreground whitespace-nowrap"
            style={{ left: `${Math.max(18, Math.min(82, zeroPos))}%` }}
          >
            0.00pp (No Effect)
          </span>
          <span className="absolute right-0">+{maxDomain.toFixed(1)}pp</span>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        {crossesZero
          ? "The interval crosses 0.00pp — true difference could still be zero or negative."
          : "The entire confidence interval lies away from 0.00pp, consistent with statistical separation."}
      </p>
    </div>
  );
}

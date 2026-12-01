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
import { formatINR, formatNumber, cn } from "@/lib/utils";

export const CHART_THEME = {
  indigo: "#39358B",
  indigoSolid: "#39358B",
  indigoSoft: "#8B5CF6",
  coral: "#FF9276",
  mint: "#45CDB0",
  emerald: "#45CDB0",
  yellow: "#F8CD59",
  amber: "#F8CD59",
  purple: "#8B5CF6",
  cyan: "#55BBD5",
  rose: "#E76F70",
  axisText: "var(--text-secondary)",
  gridStroke: "var(--border-subtle)",
};

export const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "var(--bg-surface)",
  borderColor: "var(--border-subtle)",
  borderWidth: "1px",
  borderStyle: "solid",
  borderRadius: "0.75rem",
  fontSize: "12px",
  color: "var(--text-primary)",
  boxShadow: "var(--card-shadow-hover)",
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
            strokeWidth={2}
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

const PERIOD_PILLS = [
  { days: 7, label: "7D" },
  { days: 30, label: "30D" },
  { days: 90, label: "90D" },
  { days: 95, label: "All" },
] as const;

export function AcquisitionTrendChart({
  trends,
  periodDays,
  onPeriodChange,
}: {
  trends: TrendPoint[];
  periodDays?: number;
  onPeriodChange?: (days: number) => void;
}) {
  const [mode, setMode] = useState<"activation" | "dual" | "visitors">("activation");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {mode !== "visitors" && (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-[#39358B] dark:bg-[#938DFC]" />{" "}
                Signups
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF9276]" /> Activated
              </span>
            </>
          )}
          {mode !== "activation" && (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="h-2.5 w-2.5 rounded-full bg-[#45CDB0]" /> Visitors
              {mode === "dual" && " (Left axis)"}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Trend chart metric scale"
          className="inline-flex rounded-xl border border-border bg-elevated p-1 text-[11px]"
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
                "rounded-lg px-2.5 py-1 font-medium transition-all duration-150",
                mode === tab.id
                  ? "bg-surface text-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "dual" ? (
            <LineChart data={trends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={CHART_THEME.gridStroke} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
                minTickGap={24}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: CHART_THEME.mint }}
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
                stroke={CHART_THEME.mint}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="signups"
                name="Signups (Right)"
                stroke={CHART_THEME.indigo}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="activated_users"
                name="Activated (Right)"
                stroke={CHART_THEME.coral}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          ) : mode === "visitors" ? (
            <AreaChart data={trends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="visitorsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_THEME.mint} stopOpacity={0.26} />
                  <stop offset="95%" stopColor={CHART_THEME.mint} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={CHART_THEME.gridStroke} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
                minTickGap={24}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Area
                type="monotone"
                dataKey="visitors"
                name="Visitors"
                stroke={CHART_THEME.mint}
                fill="url(#visitorsGrad)"
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </AreaChart>
          ) : (
            <AreaChart data={trends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="signupsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_THEME.indigo} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={CHART_THEME.indigo} stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="activatedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_THEME.coral} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={CHART_THEME.coral} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={CHART_THEME.gridStroke} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => String(v).slice(5)}
                minTickGap={24}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Area
                type="monotone"
                dataKey="signups"
                name="Signups"
                stroke={CHART_THEME.indigo}
                fill="url(#signupsGrad)"
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="activated_users"
                name="Activated"
                stroke={CHART_THEME.coral}
                fill="url(#activatedGrad)"
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Reference-Inspired Pill Timeframe Bar with Coral Active State */}
      {typeof periodDays === "number" && onPeriodChange && (
        <div
          role="group"
          aria-label="Growth performance timeframe"
          className="flex flex-wrap items-center justify-center gap-2 pt-1"
        >
          {PERIOD_PILLS.map((pill) => {
            const active = periodDays === pill.days;
            return (
              <button
                key={pill.days}
                type="button"
                onClick={() => onPeriodChange(pill.days)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150",
                  active
                    ? "bg-coral text-white shadow-soft"
                    : "bg-elevated text-muted-foreground hover:bg-border/60 hover:text-foreground"
                )}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      )}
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
      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-elevated p-1 text-[11px]">
        {(Object.keys(metricLabel) as ChannelMetricKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setMetric(key)}
            className={cn(
              "flex-1 rounded-lg px-2 py-1 font-medium transition-colors whitespace-nowrap",
              metric === key
                ? "bg-surface text-foreground shadow-soft"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {metricLabel[key]}
          </button>
        ))}
      </div>

      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sorted} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 4" stroke={CHART_THEME.gridStroke} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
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
                  ? CHART_THEME.coral
                  : metric === "activated_users"
                  ? CHART_THEME.mint
                  : CHART_THEME.indigo
              }
              radius={[0, 6, 6, 0]}
              barSize={16}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * Semicircular progress arc strictly bound to a real percentage [0..100] (e.g. Activation Rate).
 */
export function ActivationRadialProgress({
  valuePct,
  label = "Activation rate",
  sublabel = "Activated / New Signups",
}: {
  valuePct: number;
  label?: string;
  sublabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, valuePct));
  const radius = 58;
  const circumference = Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 148 92" className="h-28 w-44" aria-label={`${label}: ${clamped.toFixed(1)}%`}>
          <defs>
            <linearGradient id="radialIndigoCoral" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#39358B" />
              <stop offset="100%" stopColor="#FF9276" />
            </linearGradient>
          </defs>
          <path
            d="M 16 76 A 58 58 0 0 1 132 76"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 16 76 A 58 58 0 0 1 132 76"
            fill="none"
            stroke="url(#radialIndigoCoral)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute bottom-2 text-center">
          <div className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {clamped.toFixed(1)}%
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
        </div>
      </div>
      <div className="mt-1 text-[11px] text-text-muted">{sublabel}</div>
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
    <div className="space-y-2.5 rounded-xl border border-border bg-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">
          {confidenceLevel}% Confidence Interval (Difference in Conversion Rate)
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          [{ciLow >= 0 ? "+" : ""}
          {ciLow.toFixed(2)}pp, {ciHigh >= 0 ? "+" : ""}
          {ciHigh.toFixed(2)}pp]
        </span>
      </div>

      <div className="relative h-12 select-none pt-3">
        <div className="relative h-2.5 w-full rounded-full bg-border">
          <div
            className={cn(
              "absolute top-0 h-2.5 rounded-full",
              crossesZero
                ? "bg-[#F8CD59]"
                : pointEstimate > 0
                ? "bg-[#45CDB0]"
                : "bg-[#E76F70]"
            )}
            style={{ left: `${lowPos}%`, width: `${Math.max(2, highPos - lowPos)}%` }}
          />
          <div
            className="absolute -top-2.5 -bottom-2.5 w-[2px] bg-foreground/75"
            style={{ left: `${zeroPos}%` }}
            title="Zero effect (0.00pp)"
          />
          <div
            className="absolute -top-1 h-4.5 w-4.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-surface bg-primary shadow"
            style={{ left: `${pointPos}%` }}
            title={`Observed lift: ${pointEstimate >= 0 ? "+" : ""}${pointEstimate.toFixed(2)}pp`}
          />
        </div>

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

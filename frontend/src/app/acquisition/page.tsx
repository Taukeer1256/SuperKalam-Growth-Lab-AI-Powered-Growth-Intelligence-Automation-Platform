"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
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
import { Check, Copy, Link2, Sparkles } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { ChannelBreakdown, apiFetch } from "@/lib/api";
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
import { DashboardSkeleton, ErrorState, PageHeader, SyntheticDataBanner } from "@/components/ui/StateBanners";

interface AcquisitionData {
  is_synthetic_data: boolean;
  data_disclaimer: string;
  period_days: number;
  start_date: string;
  end_date: string;
  totals: {
    visitors: number;
    signups: number;
    blended_cvr_pct: number;
    spend_inr: number;
    blended_cac_inr: number;
    attributed_revenue_inr: number;
  };
  channels: ChannelBreakdown[];
  daily_channel_series: Array<Record<string, string | number>>;
  recommendations: Array<{ priority: string; channel: string; recommendation: string }>;
}

export default function AcquisitionPage() {
  const { toast } = useAppContext();
  const [periodDays, setPeriodDays] = useState(30);
  const [data, setData] = useState<AcquisitionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [baseUrl, setBaseUrl] = useState("https://example-growthlab.local/assessment");
  const [utmSource, setUtmSource] = useState("youtube");
  const [utmMedium, setUtmMedium] = useState("video_short");
  const [utmCampaign, setUtmCampaign] = useState("upsc_readiness_diag_q4");
  const [utmContent, setUtmContent] = useState("pinned_comment_cta");
  const [utmTerm, setUtmTerm] = useState("upsc_prelims_2026");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AcquisitionData>(`/api/analytics/acquisition?period_days=${days}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load acquisition data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(periodDays);
  }, [periodDays, load]);

  const builtUtmUrl = useMemo(() => {
    try {
      const url = new URL(baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`);
      if (utmSource.trim()) url.searchParams.set("utm_source", utmSource.trim());
      if (utmMedium.trim()) url.searchParams.set("utm_medium", utmMedium.trim());
      if (utmCampaign.trim()) url.searchParams.set("utm_campaign", utmCampaign.trim());
      if (utmContent.trim()) url.searchParams.set("utm_content", utmContent.trim());
      if (utmTerm.trim()) url.searchParams.set("utm_term", utmTerm.trim());
      return url.toString();
    } catch {
      return "Enter a valid base URL (e.g., https://example-growthlab.local/assessment)";
    }
  }, [baseUrl, utmSource, utmMedium, utmCampaign, utmContent, utmTerm]);

  const handleCopyUtm = async () => {
    await navigator.clipboard.writeText(builtUtmUrl);
    setCopied(true);
    toast({ title: "UTM URL copied", description: "Ready for campaign tracking." });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acquisition & UTM lab"
        description="Compare organic, social, referral, owned, and paid channels alongside campaign link attribution."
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

      <SyntheticDataBanner
        title="Illustrative Attribution"
        subtitle="Channel costs, CAC, and revenue attribution are synthetic estimates—never verified company performance."
      />

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={() => load(periodDays)} />}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
            {[
              ["Total Visitors", formatNumber(data.totals.visitors)],
              ["Total Signups", formatNumber(data.totals.signups)],
              ["Blended CVR", `${data.totals.blended_cvr_pct.toFixed(2)}%`],
              ["Campaign Spend", formatINR(data.totals.spend_inr)],
              ["Blended CAC", formatINR(data.totals.blended_cac_inr)],
              ["Attrib. Revenue", formatINR(data.totals.attributed_revenue_inr)],
            ].map(([label, val]) => (
              <Card key={label}>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">{label}</div>
                  <div className="mt-1.5 text-lg font-semibold tabular-nums">{val}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily signups by channel</CardTitle>
                <CardDescription>Organic Search vs YouTube vs Instagram vs Paid</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.daily_channel_series} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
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
                    <Line type="monotone" dataKey="organic_search" name="Organic Search" stroke={CHART_THEME.emerald} strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="youtube" name="YouTube" stroke={CHART_THEME.indigo} strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="instagram" name="Instagram" stroke={CHART_THEME.amber} strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="paid_campaigns" name="Paid Campaigns" stroke={CHART_THEME.rose} strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversion vs activation rate (%)</CardTitle>
                <CardDescription>Higher signup CVR &amp; Day-1 activation signal strong channel fit</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.channels} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                    <XAxis
                      dataKey="channel_name"
                      tick={{ fontSize: 10, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      unit="%"
                      tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="conversion_rate_pct" name="Signup CVR (%)" fill={CHART_THEME.indigoSolid} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="activation_rate_pct" name="Activation (%)" fill={CHART_THEME.emerald} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Channel performance matrix</CardTitle>
              <CardDescription>Computed from synthetic session &amp; spend records</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-border bg-elevated/40 text-muted-foreground">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Channel</th>
                    <th className="py-2.5 px-3 font-medium text-right">Visitors</th>
                    <th className="py-2.5 px-3 font-medium text-right">Signups</th>
                    <th className="py-2.5 px-3 font-medium text-right">Signup CVR</th>
                    <th className="py-2.5 px-3 font-medium text-right">Activation</th>
                    <th className="py-2.5 px-3 font-medium text-right">Engagement</th>
                    <th className="py-2.5 px-3 font-medium text-right">Spend</th>
                    <th className="py-2.5 px-3 font-medium text-right">CAC</th>
                    <th className="py-2.5 px-4 font-medium text-right">Est. Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {data.channels.map((c) => (
                    <tr key={c.channel_slug} className="hover:bg-elevated/35">
                      <td className="py-2.5 px-4 font-medium">
                        {c.channel_name}
                        <span className="ml-2 text-[10px] text-muted-foreground uppercase">
                          {c.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">{formatNumber(c.visitors)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">{formatNumber(c.signups)}</td>
                      <td className="py-2.5 px-3 text-right">{c.conversion_rate_pct.toFixed(2)}%</td>
                      <td className="py-2.5 px-3 text-right">{c.activation_rate_pct.toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right">{c.avg_engagement_minutes.toFixed(1)} min</td>
                      <td className="py-2.5 px-3 text-right">{formatINR(c.spend_inr)}</td>
                      <td className="py-2.5 px-3 text-right">{formatINR(c.cac_inr)}</td>
                      <td className="py-2.5 px-4 text-right">{formatINR(c.revenue_inr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-start">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-primary-accent" /> UTM campaign URL builder
                </CardTitle>
                <CardDescription>
                  Generate clean attribution links for YouTube Shorts, Instagram carousels, email digests &amp; referrals
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <label className="font-medium">Landing Page Base URL</label>
                  <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="mt-1" />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-medium">utm_source</label>
                    <Input value={utmSource} onChange={(e) => setUtmSource(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">utm_medium</label>
                    <Input value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">utm_campaign</label>
                    <Input value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">utm_content</label>
                    <Input value={utmContent} onChange={(e) => setUtmContent(e.target.value)} className="mt-1" />
                  </div>
                </div>
                <div>
                  <label className="font-medium">utm_term (optional keyword/topic)</label>
                  <Input value={utmTerm} onChange={(e) => setUtmTerm(e.target.value)} className="mt-1" />
                </div>
                <div className="rounded-lg border border-border bg-elevated/45 p-3">
                  <div className="text-[11px] font-medium text-muted-foreground">Generated Campaign URL</div>
                  <div className="mt-1 break-all font-mono text-xs text-foreground">{builtUtmUrl}</div>
                </div>
                <Button onClick={handleCopyUtm} size="sm">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied!" : "Copy UTM Link"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary-accent" /> Calculated recommendations
                </CardTitle>
                <CardDescription>
                  Derived automatically from synthetic channel efficiency metrics
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.recommendations.map((r, i) => (
                  <div key={i} className="rounded-lg border border-border bg-elevated/35 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{r.channel}</span>
                      <Badge variant={r.priority === "High" ? "default" : "secondary"}>
                        {r.priority} Priority
                      </Badge>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-muted-foreground">{r.recommendation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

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

  // UTM Builder state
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
      <SyntheticDataBanner
        title="Illustrative Acquisition & Attribution Data"
        subtitle="Channel visitors, costs, CAC, and revenue attribution are synthetic demonstration estimates—never verified company performance."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Acquisition Analytics &amp; UTM Lab</h2>
          <p className="text-xs text-muted-foreground">
            Compare organic, social, referral, owned, and paid channels alongside campaign link builder.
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
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Total Visitors</div>
                <div className="mt-1 text-lg font-bold">{formatNumber(data.totals.visitors)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Total Signups</div>
                <div className="mt-1 text-lg font-bold">{formatNumber(data.totals.signups)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Blended CVR</div>
                <div className="mt-1 text-lg font-bold">{data.totals.blended_cvr_pct.toFixed(2)}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Campaign Spend</div>
                <div className="mt-1 text-lg font-bold">{formatINR(data.totals.spend_inr)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Blended CAC</div>
                <div className="mt-1 text-lg font-bold">{formatINR(data.totals.blended_cac_inr)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground">Attrib. Revenue</div>
                <div className="mt-1 text-lg font-bold">{formatINR(data.totals.attributed_revenue_inr)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily Signups by Top Channels</CardTitle>
                <CardDescription>Organic Search vs YouTube vs Paid Campaigns (Synthetic)</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.daily_channel_series}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Line type="monotone" dataKey="organic_search" name="Organic Search" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="youtube" name="YouTube" stroke="#6366f1" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="instagram" name="Instagram" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="paid_campaigns" name="Paid Campaigns" stroke="#f43f5e" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Channel Conversion Rate (%) vs CAC</CardTitle>
                <CardDescription>Higher conversion + lower CAC indicates compounding growth leverage</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.channels}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="channel_name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="conversion_rate_pct" name="Signup CVR (%)" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="activation_rate_pct" name="Activation (%)" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Channel Breakdown Table */}
          <Card>
            <CardHeader>
              <CardTitle>Channel Performance &amp; Illustrative Attribution Matrix</CardTitle>
              <CardDescription>All figures computed from synthetic session &amp; spend records</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Channel</th>
                    <th className="py-2 px-3 font-medium text-right">Visitors</th>
                    <th className="py-2 px-3 font-medium text-right">Signups</th>
                    <th className="py-2 px-3 font-medium text-right">Signup CVR</th>
                    <th className="py-2 px-3 font-medium text-right">Activation</th>
                    <th className="py-2 px-3 font-medium text-right">Engagement</th>
                    <th className="py-2 px-3 font-medium text-right">Spend</th>
                    <th className="py-2 px-3 font-medium text-right">CAC</th>
                    <th className="py-2 pl-3 font-medium text-right">Est. Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.channels.map((c) => (
                    <tr key={c.channel_slug} className="hover:bg-muted/30">
                      <td className="py-2.5 pr-3 font-medium">
                        {c.channel_name}
                        <span className="ml-2 text-[10px] text-muted-foreground uppercase">
                          {c.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">{formatNumber(c.visitors)}</td>
                      <td className="py-2.5 px-3 text-right font-medium">{formatNumber(c.signups)}</td>
                      <td className="py-2.5 px-3 text-right">{c.conversion_rate_pct.toFixed(2)}%</td>
                      <td className="py-2.5 px-3 text-right">{c.activation_rate_pct.toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right">{c.avg_engagement_minutes.toFixed(1)} min</td>
                      <td className="py-2.5 px-3 text-right">{formatINR(c.spend_inr)}</td>
                      <td className="py-2.5 px-3 text-right">{formatINR(c.cac_inr)}</td>
                      <td className="py-2.5 pl-3 text-right">{formatINR(c.revenue_inr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* UTM Builder */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-primary" /> UTM Campaign URL Builder
                </CardTitle>
                <CardDescription>
                  Generate clean attribution links for YouTube Shorts, Instagram carousels, email digests &amp; referrals
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-xs font-medium">Landing Page Base URL</label>
                  <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="mt-1" />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium">utm_source</label>
                    <Input value={utmSource} onChange={(e) => setUtmSource(e.target.value)} className="mt-1" placeholder="youtube, instagram, newsletter" />
                  </div>
                  <div>
                    <label className="text-xs font-medium">utm_medium</label>
                    <Input value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} className="mt-1" placeholder="video_short, carousel, referral" />
                  </div>
                  <div>
                    <label className="text-xs font-medium">utm_campaign</label>
                    <Input value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} className="mt-1" placeholder="upsc_readiness_diag" />
                  </div>
                  <div>
                    <label className="text-xs font-medium">utm_content</label>
                    <Input value={utmContent} onChange={(e) => setUtmContent(e.target.value)} className="mt-1" placeholder="pinned_comment_v1" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium">utm_term (optional keyword/topic)</label>
                  <Input value={utmTerm} onChange={(e) => setUtmTerm(e.target.value)} className="mt-1" />
                </div>
                <div className="rounded-lg border bg-muted/40 p-3">
                  <div className="text-[11px] font-medium text-muted-foreground">Generated Campaign URL</div>
                  <div className="mt-1 break-all font-mono text-xs">{builtUtmUrl}</div>
                </div>
                <Button onClick={handleCopyUtm} size="sm">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied!" : "Copy UTM Link"}
                </Button>
              </CardContent>
            </Card>

            {/* Computed Recommendations */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" /> Calculated Channel Recommendations
                </CardTitle>
                <CardDescription>
                  Derived automatically from synthetic channel efficiency metrics
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.recommendations.map((r, i) => (
                  <div key={i} className="rounded-lg border bg-muted/30 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{r.channel}</span>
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

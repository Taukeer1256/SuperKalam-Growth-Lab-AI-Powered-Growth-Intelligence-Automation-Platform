"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, HelpCircle, Split } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import {
  CHART_THEME,
  ConfidenceIntervalChart,
  TOOLTIP_STYLE,
} from "@/components/charts/AnalyticsCharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CollapsibleSection,
  Input,
  Select,
} from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/StateBanners";

interface ABResult {
  experiment_name: string;
  control_visitors: number;
  control_conversions: number;
  variant_visitors: number;
  variant_conversions: number;
  control_rate_pct: number;
  variant_rate_pct: number;
  absolute_improvement_pct: number;
  relative_uplift_pct: number;
  confidence_interval_pct: [number, number];
  p_value: number;
  z_score: number;
  fisher_exact_p_value: number | null;
  is_statistically_significant: boolean;
  confidence_level_pct: number;
  statistical_power_pct: number;
  estimated_sample_size_per_variant: number;
  total_required_sample_size: number;
  sample_adequacy_pct: number;
  small_sample_warning: boolean;
  warnings: string[];
  statistical_interpretation: string;
  business_significance_note: string;
}

const PRESETS = {
  significant: {
    name: "Landing Page: Readiness Assessment CTA vs Generic Hero (Synthetic)",
    cVis: 2800,
    cConv: 146,
    vVis: 2820,
    vConv: 208,
  },
  inconclusive: {
    name: "Inconclusive Test: Secondary CTA Copy Variant (Synthetic)",
    cVis: 1500,
    cConv: 90,
    vVis: 1510,
    vConv: 96,
  },
  small: {
    name: "Early Pilot: Daily Quiz Reminder Modal (Small Sample)",
    cVis: 22,
    cConv: 2,
    vVis: 24,
    vConv: 5,
  },
};

export default function ABTestingPage() {
  const [scenario, setScenario] = useState<keyof typeof PRESETS>("significant");
  const [experimentName, setExperimentName] = useState(PRESETS.significant.name);
  const [controlVisitors, setControlVisitors] = useState(PRESETS.significant.cVis);
  const [controlConversions, setControlConversions] = useState(PRESETS.significant.cConv);
  const [variantVisitors, setVariantVisitors] = useState(PRESETS.significant.vVis);
  const [variantConversions, setVariantConversions] = useState(PRESETS.significant.vConv);
  const [baselineCr, setBaselineCr] = useState("5.2");
  const [mde, setMde] = useState(20);
  const [confidence, setConfidence] = useState(95);
  const [power, setPower] = useState(80);

  const [result, setResult] = useState<ABResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const calculate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ABResult>("/api/ab-test/calculate", {
        method: "POST",
        body: JSON.stringify({
          experiment_name: experimentName,
          control_visitors: controlVisitors,
          control_conversions: controlConversions,
          variant_visitors: variantVisitors,
          variant_conversions: variantConversions,
          baseline_conversion_rate_pct: baselineCr ? Number(baselineCr) : null,
          minimum_detectable_effect_pct: mde,
          confidence_level_pct: confidence,
          statistical_power_pct: power,
        }),
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid inputs");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [
    experimentName,
    controlVisitors,
    controlConversions,
    variantVisitors,
    variantConversions,
    baselineCr,
    mde,
    confidence,
    power,
  ]);

  useEffect(() => {
    calculate();
  }, [calculate]);

  const handleScenarioChange = (key: keyof typeof PRESETS) => {
    setScenario(key);
    const p = PRESETS[key];
    setExperimentName(p.name);
    setControlVisitors(p.cVis);
    setControlConversions(p.cConv);
    setVariantVisitors(p.vVis);
    setVariantConversions(p.vConv);
  };

  const getRecommendedAction = (res: ABResult) => {
    if (res.small_sample_warning) {
      return "Hold decision — sample counts are too small for reliable inference. Keep running until both arms exceed planned thresholds.";
    }
    if (res.is_statistically_significant && res.sample_adequacy_pct < 100) {
      return `Statistically significant (p = ${res.p_value.toFixed(4)}), but planned sample adequacy is ${res.sample_adequacy_pct.toFixed(0)}% (${formatNumber(res.control_visitors + res.variant_visitors)} of ${formatNumber(res.total_required_sample_size)}). Continue collecting data to avoid peeking bias and verify downstream D7 activation before shipping.`;
    }
    if (res.is_statistically_significant) {
      return "Statistically significant and adequately powered. Validate downstream retention and implementation ROI before full rollout.";
    }
    return "Insufficient evidence to reject the null hypothesis. Continue running toward the planned sample target or test a stronger product change.";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="A/B testing lab"
        description="Two-proportion hypothesis testing, confidence intervals, and power-based sample planning powered by SciPy."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="ab-preset" className="text-xs font-medium text-muted-foreground">
              Sample scenario:
            </label>
            <Select
              id="ab-preset"
              value={scenario}
              onChange={(e) => handleScenarioChange(e.target.value as keyof typeof PRESETS)}
              className="w-60 h-8 text-xs"
            >
              <option value="significant">Clear Winner (Synthetic)</option>
              <option value="inconclusive">Inconclusive Result</option>
              <option value="small">Small Sample Edge Case</option>
            </Select>
          </div>
        }
      />

      {/* Compact Two-Column Layout with items-start */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Column: Compact Configuration */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Split className="h-4 w-4 text-primary-accent" /> Experiment configuration
            </CardTitle>
            <CardDescription>
              Preloaded scenario uses synthetic demonstration counts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <label className="font-medium text-foreground">Experiment name</label>
              <Input
                value={experimentName}
                onChange={(e) => setExperimentName(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-elevated/40 p-3">
              <div className="col-span-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Control Group
              </div>
              <div>
                <label className="font-medium text-foreground">Visitors</label>
                <Input
                  type="number"
                  min={1}
                  value={controlVisitors}
                  onChange={(e) => setControlVisitors(Number(e.target.value) || 0)}
                  className="mt-1 tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-foreground">Conversions</label>
                <Input
                  type="number"
                  min={0}
                  value={controlConversions}
                  onChange={(e) => setControlConversions(Number(e.target.value) || 0)}
                  className="mt-1 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-elevated/40 p-3">
              <div className="col-span-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Variant Group
              </div>
              <div>
                <label className="font-medium text-foreground">Visitors</label>
                <Input
                  type="number"
                  min={1}
                  value={variantVisitors}
                  onChange={(e) => setVariantVisitors(Number(e.target.value) || 0)}
                  className="mt-1 tabular-nums"
                />
              </div>
              <div>
                <label className="font-medium text-foreground">Conversions</label>
                <Input
                  type="number"
                  min={0}
                  value={variantConversions}
                  onChange={(e) => setVariantConversions(Number(e.target.value) || 0)}
                  className="mt-1 tabular-nums"
                />
              </div>
            </div>

            <CollapsibleSection
              title="Advanced statistical settings"
              subtitle={`${confidence}% conf · ${power}% power · ${mde}% MDE`}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium">Baseline CR (%)</label>
                  <Input
                    type="number"
                    step="0.1"
                    value={baselineCr}
                    onChange={(e) => setBaselineCr(e.target.value)}
                    className="mt-1 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-medium">Min Detectable Effect (%)</label>
                  <Input
                    type="number"
                    step="1"
                    value={mde}
                    onChange={(e) => setMde(Number(e.target.value) || 5)}
                    className="mt-1 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-medium">Confidence level</label>
                  <Select
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value))}
                    className="mt-1"
                  >
                    <option value={90}>90% (α = 0.10)</option>
                    <option value={95}>95% (α = 0.05)</option>
                    <option value={99}>99% (α = 0.01)</option>
                  </Select>
                </div>
                <div>
                  <label className="font-medium">Statistical power</label>
                  <Select
                    value={power}
                    onChange={(e) => setPower(Number(e.target.value))}
                    className="mt-1"
                  >
                    <option value={80}>80%</option>
                    <option value={85}>85%</option>
                    <option value={90}>90%</option>
                  </Select>
                </div>
              </div>
            </CollapsibleSection>

            <Button onClick={calculate} disabled={loading} className="w-full">
              {loading ? "Calculating..." : "Calculate results"}
            </Button>

            {error && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: Result Summary, CI Visualization & Progressive Disclosure */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              <Card
                className={
                  result.is_statistically_significant
                    ? "border-border bg-pastel-mint"
                    : "bg-surface"
                }
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {result.is_statistically_significant ? (
                        <CheckCircle2 className="h-5 w-5 text-success" />
                      ) : (
                        <HelpCircle className="h-5 w-5 text-warning" />
                      )}
                      <h3 className="text-base font-semibold text-foreground">
                        {result.is_statistically_significant
                          ? "Statistically Significant Result"
                          : "Inconclusive / Not Yet Significant"}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={result.is_statistically_significant ? "success" : "warning"}>
                        p = {result.p_value.toFixed(4)}
                      </Badge>
                      <Badge variant={result.sample_adequacy_pct >= 100 ? "success" : "outline"}>
                        Sample: {result.sample_adequacy_pct.toFixed(0)}% of plan
                      </Badge>
                    </div>
                  </div>

                  {/* Primary Metric Strip */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                      <div className="text-[11px] text-muted-foreground">Control CR</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums">
                        {result.control_rate_pct.toFixed(2)}%
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {formatNumber(result.control_conversions)}/{formatNumber(result.control_visitors)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                      <div className="text-[11px] text-muted-foreground">Variant CR</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums">
                        {result.variant_rate_pct.toFixed(2)}%
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {formatNumber(result.variant_conversions)}/{formatNumber(result.variant_visitors)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                      <div className="text-[11px] text-muted-foreground">Relative Uplift</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums text-primary-accent">
                        {result.relative_uplift_pct >= 0 ? "+" : ""}
                        {result.relative_uplift_pct.toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {result.absolute_improvement_pct >= 0 ? "+" : ""}
                        {result.absolute_improvement_pct.toFixed(2)}pp diff
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                      <div className="text-[11px] text-muted-foreground">Sample Adequacy</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums">
                        {result.sample_adequacy_pct.toFixed(0)}%
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          className={`h-full rounded-full ${
                            result.sample_adequacy_pct >= 100 ? "bg-mint" : "bg-yellow"
                          }`}
                          style={{ width: `${Math.min(100, result.sample_adequacy_pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Confidence Interval with 0.00pp Reference Line */}
                  <ConfidenceIntervalChart
                    ciLow={result.confidence_interval_pct[0]}
                    ciHigh={result.confidence_interval_pct[1]}
                    pointEstimate={result.absolute_improvement_pct}
                    confidenceLevel={result.confidence_level_pct}
                  />

                  {/* Warnings (Pale Yellow) */}
                  {result.warnings.length > 0 && (
                    <div className="rounded-xl border border-yellow/40 bg-pastel-yellow p-3.5 text-xs space-y-1">
                      <div className="font-semibold flex items-center gap-1.5 text-[#9B6E09] dark:text-[#F8CD59]">
                        <AlertTriangle className="h-3.5 w-3.5" /> Power &amp; Sample Diagnostics
                      </div>
                      {result.warnings.map((w, idx) => (
                        <div key={idx} className="text-foreground/85">
                          • {w}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Recommended Next Action */}
                  <div className="rounded-xl border border-border bg-pastel-purple p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-foreground">Recommended next action</div>
                    <p className="text-muted-foreground leading-relaxed">
                      {getRecommendedAction(result)}
                    </p>
                  </div>

                  {/* Expandable Detailed Statistical & Business Significance */}
                  <CollapsibleSection
                    title="Statistical details & business significance"
                    subtitle={`Z = ${result.z_score.toFixed(2)} · Need ${formatNumber(result.estimated_sample_size_per_variant)}/arm`}
                  >
                    <div className="space-y-2.5 text-xs text-muted-foreground leading-relaxed">
                      <div>
                        <strong className="text-foreground">Statistical Interpretation: </strong>
                        {result.statistical_interpretation}
                      </div>
                      <div>
                        <strong className="text-foreground">Exact Diagnostics: </strong>
                        Z-score: <span className="font-mono">{result.z_score.toFixed(4)}</span> ·
                        Two-proportion p-value: <span className="font-mono">{result.p_value.toFixed(6)}</span>
                        {result.fisher_exact_p_value !== null && (
                          <>
                            {" "}· Fisher Exact p: <span className="font-mono">{result.fisher_exact_p_value.toFixed(6)}</span>
                          </>
                        )}
                        {" "}· Planned sample needed:{" "}
                        <span className="font-mono">
                          {formatNumber(result.estimated_sample_size_per_variant)}/variant
                        </span>{" "}
                        ({formatNumber(result.total_required_sample_size)} total).
                      </div>
                      <div>
                        <strong className="text-foreground">Statistical vs Business Significance: </strong>
                        {result.business_significance_note}
                      </div>
                    </div>
                  </CollapsibleSection>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Conversion rate comparison</CardTitle>
                  <CardDescription>{result.experiment_name}</CardDescription>
                </CardHeader>
                <CardContent className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { arm: "Control", conversion_rate: result.control_rate_pct },
                        { arm: "Variant", conversion_rate: result.variant_rate_pct },
                      ]}
                      margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke={CHART_THEME.gridStroke} strokeOpacity={0.45} />
                      <XAxis
                        dataKey="arm"
                        tick={{ fontSize: 12, fill: "var(--text-primary)" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        unit="%"
                        tick={{ fontSize: 11, fill: CHART_THEME.axisText }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(val: number) => [`${val.toFixed(2)}%`, "Conversion Rate"]}
                      />
                      <Bar
                        dataKey="conversion_rate"
                        name="Conversion Rate (%)"
                        radius={[8, 8, 0, 0]}
                        barSize={56}
                        isAnimationActive={false}
                      >
                        <Cell fill={CHART_THEME.indigo} />
                        <Cell fill={CHART_THEME.coral} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

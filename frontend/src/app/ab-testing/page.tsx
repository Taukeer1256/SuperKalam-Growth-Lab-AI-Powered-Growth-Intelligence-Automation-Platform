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
import { AlertTriangle, CheckCircle2, HelpCircle, Split } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui/primitives";
import { SyntheticDataBanner } from "@/components/ui/StateBanners";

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

export default function ABTestingPage() {
  const [experimentName, setExperimentName] = useState(
    "Sample Landing Page: Readiness Assessment CTA vs Generic Hero (Synthetic)"
  );
  const [controlVisitors, setControlVisitors] = useState(2800);
  const [controlConversions, setControlConversions] = useState(146);
  const [variantVisitors, setVariantVisitors] = useState(2820);
  const [variantConversions, setVariantConversions] = useState(208);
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

  const loadPreset = (preset: "significant" | "small" | "inconclusive") => {
    if (preset === "significant") {
      setExperimentName("Sample Landing Page: Readiness Assessment CTA vs Generic Hero (Synthetic)");
      setControlVisitors(2800);
      setControlConversions(146);
      setVariantVisitors(2820);
      setVariantConversions(208);
    } else if (preset === "small") {
      setExperimentName("Early Pilot: Daily Quiz Reminder Modal (Small Sample)");
      setControlVisitors(22);
      setControlConversions(2);
      setVariantVisitors(24);
      setVariantConversions(5);
    } else {
      setExperimentName("Inconclusive Test: Button Color Variant (Synthetic)");
      setControlVisitors(1500);
      setControlConversions(90);
      setVariantVisitors(1510);
      setVariantConversions(96);
    }
  };

  return (
    <div className="space-y-6">
      <SyntheticDataBanner
        title="A/B Testing Statistical Lab"
        subtitle="Powered by SciPy/NumPy two-proportion Z-test & Fisher's exact test. Preloaded scenario uses synthetic demonstration counts."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">A/B Testing Statistical Lab</h2>
          <p className="text-xs text-muted-foreground">
            Evaluate conversion lift, confidence intervals, p-value, and required sample sizes accurately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => loadPreset("significant")}>
            Sample: Clear Winner
          </Button>
          <Button size="sm" variant="outline" onClick={() => loadPreset("inconclusive")}>
            Sample: Inconclusive
          </Button>
          <Button size="sm" variant="outline" onClick={() => loadPreset("small")}>
            Sample: Small Sample Edge Case
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Inputs */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Split className="h-4 w-4 text-primary" /> Experiment Parameters
            </CardTitle>
            <CardDescription>Enter control &amp; variant observations + power planning settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 text-xs">
            <div>
              <label className="font-medium">Experiment Label</label>
              <Input value={experimentName} onChange={(e) => setExperimentName(e.target.value)} className="mt-1" />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/25 p-3">
              <div>
                <label className="font-medium">Control Visitors</label>
                <Input
                  type="number"
                  min={1}
                  value={controlVisitors}
                  onChange={(e) => setControlVisitors(Number(e.target.value) || 0)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Control Conversions</label>
                <Input
                  type="number"
                  min={0}
                  value={controlConversions}
                  onChange={(e) => setControlConversions(Number(e.target.value) || 0)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Variant Visitors</label>
                <Input
                  type="number"
                  min={1}
                  value={variantVisitors}
                  onChange={(e) => setVariantVisitors(Number(e.target.value) || 0)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Variant Conversions</label>
                <Input
                  type="number"
                  min={0}
                  value={variantConversions}
                  onChange={(e) => setVariantConversions(Number(e.target.value) || 0)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium">Baseline CR % (Sample Calc)</label>
                <Input
                  type="number"
                  step="0.1"
                  value={baselineCr}
                  onChange={(e) => setBaselineCr(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Min Detectable Effect (%)</label>
                <Input
                  type="number"
                  step="1"
                  value={mde}
                  onChange={(e) => setMde(Number(e.target.value) || 5)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Confidence Level</label>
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
                <label className="font-medium">Statistical Power (1 - β)</label>
                <Select value={power} onChange={(e) => setPower(Number(e.target.value))} className="mt-1">
                  <option value={80}>80%</option>
                  <option value={85}>85%</option>
                  <option value={90}>90%</option>
                </Select>
              </div>
            </div>

            <Button onClick={calculate} disabled={loading} className="w-full">
              {loading ? "Calculating..." : "Calculate Statistical Significance"}
            </Button>

            {error && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              <Card
                className={
                  result.is_statistically_significant
                    ? "border-emerald-500/40"
                    : "border-amber-500/40"
                }
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {result.is_statistically_significant ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <HelpCircle className="h-5 w-5 text-amber-500" />
                      )}
                      <h3 className="text-base font-bold">
                        {result.is_statistically_significant
                          ? "Statistically Significant Result"
                          : "Inconclusive / Not Yet Significant"}
                      </h3>
                    </div>
                    <Badge variant={result.is_statistically_significant ? "success" : "warning"}>
                      p = {result.p_value.toFixed(4)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border p-3">
                      <div className="text-muted-foreground">Control CR</div>
                      <div className="mt-1 text-lg font-bold">{result.control_rate_pct.toFixed(2)}%</div>
                    </div>
                    <div className="rounded-lg border p-3">
                      <div className="text-muted-foreground">Variant CR</div>
                      <div className="mt-1 text-lg font-bold">{result.variant_rate_pct.toFixed(2)}%</div>
                    </div>
                    <div className="rounded-lg border p-3">
                      <div className="text-muted-foreground">Relative Uplift</div>
                      <div className="mt-1 text-lg font-bold text-primary">
                        {result.relative_uplift_pct >= 0 ? "+" : ""}
                        {result.relative_uplift_pct.toFixed(1)}%
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {result.absolute_improvement_pct >= 0 ? "+" : ""}
                        {result.absolute_improvement_pct.toFixed(2)}pp abs
                      </div>
                    </div>
                    <div className="rounded-lg border p-3">
                      <div className="text-muted-foreground">Sample Adequacy</div>
                      <div className="mt-1 text-lg font-bold">{result.sample_adequacy_pct.toFixed(0)}%</div>
                      <div className="text-[10px] text-muted-foreground">
                        Need {formatNumber(result.estimated_sample_size_per_variant)}/arm
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1.5">
                    <div>
                      <strong>{result.confidence_level_pct}% Confidence Interval (Diff):</strong>{" "}
                      [{result.confidence_interval_pct[0].toFixed(2)}pp, {result.confidence_interval_pct[1].toFixed(2)}pp] ·{" "}
                      <strong>Z-score:</strong> {result.z_score.toFixed(3)}
                      {result.fisher_exact_p_value !== null && (
                        <> · <strong>Fisher Exact p:</strong> {result.fisher_exact_p_value.toFixed(4)}</>
                      )}
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{result.statistical_interpretation}</p>
                  </div>

                  {result.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-1">
                      <div className="font-semibold flex items-center gap-1.5 text-amber-500">
                        <AlertTriangle className="h-4 w-4" /> Statistical Warnings
                      </div>
                      {result.warnings.map((w, idx) => (
                        <div key={idx} className="text-muted-foreground">• {w}</div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-lg border p-3 text-xs">
                    <div className="font-semibold">Statistical Significance vs Business Significance</div>
                    <p className="mt-1 text-muted-foreground leading-relaxed">
                      {result.business_significance_note}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Conversion Rate Comparison</CardTitle>
                  <CardDescription>{result.experiment_name}</CardDescription>
                </CardHeader>
                <CardContent className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { arm: "Control", conversion_rate: result.control_rate_pct },
                        { arm: "Variant", conversion_rate: result.variant_rate_pct },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="arm" tick={{ fontSize: 12 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          borderColor: "hsl(var(--border))",
                          borderRadius: "0.75rem",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="conversion_rate" name="Conversion Rate (%)" fill="#6366f1" radius={[6, 6, 0, 0]} isAnimationActive={false} />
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

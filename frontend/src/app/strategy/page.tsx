"use client";

import React, { useEffect, useState } from "react";
import { Compass, Download, Printer } from "lucide-react";
import { ExperimentItem, apiFetch } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import { Badge, Button, Card, CardContent } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/StateBanners";

const STRATEGY_SECTIONS = [
  { id: "exec-summary", label: "Executive summary" },
  { id: "personas", label: "Customer personas" },
  { id: "journey", label: "Customer journey" },
  { id: "competitors", label: "Competitor comparison" },
  { id: "funnel", label: "Growth funnel" },
  { id: "experiments", label: "Prioritized experiments" },
  { id: "roadmap", label: "30-day roadmap" },
  { id: "measurement", label: "Measurement & risks" },
];

function buildExportMarkdown(experiments: ExperimentItem[]): string {
  const top3 = experiments.slice(0, 3);
  const expTable = experiments
    .map(
      (e, i) =>
        `| ${i + 1} | ${e.name} | ${e.funnel_stage} | ${e.impact_score} | ${e.confidence_score} | ${e.ease_score} | **${e.ice_score}** | \`${e.status}\` |`
    )
    .join("\n");

  return `# SuperKalam Growth Teardown & 30-Day Execution Strategy
> Independent proof-of-work brief. Separates **[Verified Observation]**, **[Strategic Hypothesis]**, and **[Synthetic Demo Projection]**.

## 1. Executive Summary
- **[Verified Observation]**: SuperKalam is a Y Combinator-backed AI-powered education platform focused on personalized UPSC mentorship and answer evaluation.
- **[Strategic Hypothesis]**: Traditional UPSC platforms overload aspirants with 1,000+ hours of passive video courses. SuperKalam's highest-leverage wedge is delivering **instant diagnostic value before signup** paired with low-CAC organic SEO and active-recall retention loops.

## 2–5. Personas, Pain Points, Journey & Competitors
- Personas: First-attempt graduate (21–24), Time-constrained working professional (24–29), Repeat Mains veteran.
- Journey: Discovery → Free 5-Min Diagnostic → Frictionless Signup → Day-1 7-Day Plan → Daily Current Affairs Quiz → Mains Evaluation Upgrade → Peer Referral.
- White space vs Unacademy / PW / Testbook / StudyIQ / Vision IAS: rapid AI answer evaluation + interactive pre-signup diagnostics.

## 6. Fifteen Proposed Growth Experiments (Initial Status: Proposed)
| # | Experiment | Stage | I | C | E | ICE | Status |
| --- | --- | --- | :-: | :-: | :-: | :-: | --- |
${expTable}

## 7. Top Three Recommended Priorities
${top3
  .map((e, i) => `${i + 1}. **${e.name}** (ICE **${e.ice_score}**, ${e.funnel_stage}) — KPI: ${e.primary_metric}`)
  .join("\n")}

## 8. Thirty-Day Execution Roadmap
- Week 1: Ship zero-PII UPSC Readiness Assessment + event tracking + 5 UTM Shorts.
- Week 2: Landing CTA A/B test + signup friction reduction + 7-day onboarding plan handoff.
- Week 3: Human-reviewed Daily Current Affairs Quiz pipeline + first 10 programmatic UPSC SEO pages.
- Week 4: Shareable Readiness Scorecard referrals + Free-to-paid AI feedback preview + Sprint review.
`;
}

export default function StrategyPage() {
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);

  useEffect(() => {
    apiFetch<ExperimentItem[]>("/api/experiments?sort_by=ice_score&sort_order=desc")
      .then(setExperiments)
      .catch(() => {});
  }, []);

  const top3 = experiments.slice(0, 3);
  const exportMd = buildExportMarkdown(experiments);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth strategy & teardown"
        description="Founder-ready editorial brief separating verified observations, proposed hypotheses, and synthetic projections."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadTextFile("superkalam-growth-teardown.md", exportMd, "text/markdown")
              }
            >
              <Download className="h-3.5 w-3.5" /> Export Markdown
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Sticky Editorial Table of Contents */}
        <aside className="lg:col-span-3 lg:sticky lg:top-28 no-print">
          <Card>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground pb-1 border-b border-border">
                <Compass className="h-3.5 w-3.5 text-primary-accent" /> Sections
              </div>
              <nav aria-label="Strategy sections" className="space-y-1">
                {STRATEGY_SECTIONS.map((sec, idx) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
                  >
                    <span className="font-mono text-[10px] text-muted-foreground/70">
                      0{idx + 1}
                    </span>
                    <span>{sec.label}</span>
                  </a>
                ))}
              </nav>
            </CardContent>
          </Card>
        </aside>

        {/* Editorial Document Body */}
        <div className="lg:col-span-9 space-y-6 max-w-4xl">
          <Card id="exec-summary">
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">Executive Summary</Badge>
                <Badge variant="outline">Independent Proof of Work</Badge>
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                1. Strategic Thesis: Diagnostic Value Before Signup
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-2xl border border-border bg-pastel-mint p-4 space-y-1.5">
                  <Badge variant="success">Verified Observation</Badge>
                  <p className="text-foreground/85 leading-relaxed pt-1">
                    SuperKalam is a YC-backed AI education startup focused on personalized UPSC prep
                    and rapid learning feedback loops.
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-pastel-purple p-4 space-y-1.5">
                  <Badge variant="default">Strategic Hypothesis</Badge>
                  <p className="text-foreground/85 leading-relaxed pt-1">
                    Replacing generic signup gates with a 5-minute UPSC Readiness Diagnostic + Day-1
                    study plan will lower blended CAC and lift activation.
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-pastel-yellow p-4 space-y-1.5">
                  <Badge variant="warning">Synthetic Projection</Badge>
                  <p className="text-foreground/85 leading-relaxed pt-1">
                    In the 95-day synthetic model, Activation and D7 retention drive greater MRR
                    leverage than increasing top-of-funnel paid ad spend.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card id="personas">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-lg font-semibold text-foreground">
                2. Target Customer Personas &amp; Core Pain Points
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-lg border border-border p-4 space-y-1.5">
                  <div className="font-semibold text-foreground">First-Attempt Graduate (21–24)</div>
                  <p className="text-muted-foreground leading-relaxed">
                    Overwhelmed by UPSC syllabus breadth; suffers decision fatigue on daily study
                    sequencing and NCERT vs standard book choices.
                  </p>
                </div>
                <div className="rounded-lg border border-border p-4 space-y-1.5">
                  <div className="font-semibold text-foreground">Working Aspirant (24–29)</div>
                  <p className="text-muted-foreground leading-relaxed">
                    Limited to 3–4 hrs/day; needs high-yield topic prioritization, crisp mobile
                    active recall, and adaptable schedules.
                  </p>
                </div>
                <div className="rounded-lg border border-border p-4 space-y-1.5">
                  <div className="font-semibold text-foreground">Repeat Prelims / Mains Veteran</div>
                  <p className="text-muted-foreground leading-relaxed">
                    Frustrated by 5–14 day test-series evaluation delays; seeks rapid Mains
                    feedback and targeted weak-area diagnostics.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card id="journey">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-lg font-semibold text-foreground">3. Customer Journey Map</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                {[
                  ["1. Discovery", "YouTube Shorts, SEO concept pages, peer study groups"],
                  ["2. Pre-Signup Value", "5-minute Readiness Assessment (zero PII required)"],
                  ["3. Activation", "Editable 7-day plan + first AI feedback preview"],
                  ["4. Habit & Referral", "5-MCQ daily quiz + shareable readiness scorecard"],
                ].map(([stage, desc]) => (
                  <div key={stage} className="rounded-lg border border-border bg-elevated/35 p-3">
                    <div className="font-semibold text-primary-accent">{stage}</div>
                    <p className="mt-1 text-muted-foreground">{desc}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card id="competitors">
            <CardContent className="p-6 space-y-3">
              <h3 className="text-lg font-semibold text-foreground">
                4. Competitive Positioning &amp; SWOT Summary
              </h3>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/60 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="p-2.5 font-medium">Competitor</th>
                      <th className="p-2.5 font-medium">Primary Wedge</th>
                      <th className="p-2.5 font-medium">SuperKalam Differentiation Opportunity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    <tr>
                      <td className="p-2.5 font-medium">Unacademy / StudyIQ / PW</td>
                      <td className="p-2.5 text-muted-foreground">Live &amp; recorded video batches</td>
                      <td className="p-2.5 text-muted-foreground">Concise active recall instead of 1,000+ hr lecture backlogs</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Testbook</td>
                      <td className="p-2.5 text-muted-foreground">Programmatic SEO + objective mocks</td>
                      <td className="p-2.5 text-muted-foreground">Combine SEO quiz entry with deep subjective Mains mentorship</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Vision IAS</td>
                      <td className="p-2.5 text-muted-foreground">Legacy Abhyaas &amp; PT365 trust</td>
                      <td className="p-2.5 text-muted-foreground">Sub-minute AI answer evaluation vs multi-day human turnaround</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card id="funnel">
            <CardContent className="p-6 space-y-3">
              <h3 className="text-lg font-semibold text-foreground">
                5. AARRR Growth Funnel Opportunities
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                {[
                  ["Acquisition", "Topic-specific UPSC SEO pages with embedded 3-Q quizzes + YouTube Shorts UTM links."],
                  ["Activation", "Defer non-essential onboarding fields until after delivering diagnostic + 7-day plan."],
                  ["Retention", "Human-verified 5-MCQ daily current affairs quizzes + weekly accuracy reports (no guilt streaks)."],
                  ["Revenue & Referral", "Contextual Mains evaluation previews after 3 free sessions + shareable study-partner challenges."],
                ].map(([title, copy]) => (
                  <div key={title} className="rounded-lg border border-border p-3.5">
                    <div className="font-semibold text-foreground">{title}</div>
                    <p className="mt-1 text-muted-foreground leading-relaxed">{copy}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card id="experiments">
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-foreground">
                  6. Prioritized Proposed Experiments (ICE = I × C × E)
                </h3>
                <Badge variant="secondary">All Initial Status: Proposed</Badge>
              </div>

              {top3.length > 0 && (
                <div className="rounded-2xl border border-border bg-pastel-purple p-4 text-xs space-y-1.5">
                  <div className="font-semibold text-foreground">Top 3 ICE Priorities</div>
                  {top3.map((e, i) => (
                    <div key={e.id} className="text-muted-foreground">
                      <strong className="text-foreground">
                        {i + 1}. {e.name}
                      </strong>{" "}
                      (ICE <span className="font-mono font-semibold text-primary-accent">{e.ice_score}</span> ·{" "}
                      {e.funnel_stage}) — KPI: {e.primary_metric}
                    </div>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/60 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="p-2.5 font-medium">#</th>
                      <th className="p-2.5 font-medium">Experiment</th>
                      <th className="p-2.5 font-medium">Stage</th>
                      <th className="p-2.5 font-medium text-center">ICE</th>
                      <th className="p-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {experiments.map((e, idx) => (
                      <tr key={e.id}>
                        <td className="p-2.5 font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-2.5 font-medium text-foreground">{e.name}</td>
                        <td className="p-2.5 text-muted-foreground">{e.funnel_stage}</td>
                        <td className="p-2.5 text-center font-mono font-semibold text-primary-accent">
                          {e.ice_score}
                        </td>
                        <td className="p-2.5">
                          <Badge variant="secondary">{e.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card id="roadmap">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-lg font-semibold text-foreground">
                7. Thirty-Day Execution Roadmap (Timeline)
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                {[
                  {
                    wk: "Week 1 · Days 1–7",
                    title: "Diagnostic Wedge & Instrumentation",
                    items: [
                      "Launch zero-PII Readiness Assessment + event funnel tracking",
                      "Publish 5 YouTube Shorts + 3 carousels with UTM links",
                      "Establish human fact-check approval workflow",
                    ],
                  },
                  {
                    wk: "Week 2 · Days 8–14",
                    title: "Signup & Day-1 Activation Sprint",
                    items: [
                      "Run landing CTA A/B test until sample power target",
                      "Reduce onboarding form friction & wire 7-day study plan handoff",
                      "Compare Day-1 activation rate vs baseline",
                    ],
                  },
                  {
                    wk: "Week 3 · Days 15–21",
                    title: "Retention & Programmatic SEO",
                    items: [
                      "Launch human-reviewed Daily 5-MCQ Current Affairs draft flow",
                      "Ship first 10 UPSC GS pillar SEO pages with embedded quizzes",
                      "Activate consent-gated opt-in study reminders",
                    ],
                  },
                  {
                    wk: "Week 4 · Days 22–30",
                    title: "Referral Loop, Monetization & Review",
                    items: [
                      "Launch shareable anonymized Readiness Scorecards",
                      "Surface AI Mains feedback preview after 3 free sessions",
                      "Evaluate A/B significance & present Month-2 plan to founders",
                    ],
                  },
                ].map((phase) => (
                  <div
                    key={phase.wk}
                    className="rounded-xl border border-border bg-elevated/35 p-4 space-y-2"
                  >
                    <div className="font-mono text-[11px] font-semibold text-primary-accent">
                      {phase.wk}
                    </div>
                    <div className="text-sm font-semibold text-foreground">{phase.title}</div>
                    <ul className="space-y-1 text-muted-foreground">
                      {phase.items.map((it) => (
                        <li key={it}>• {it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card id="measurement">
            <CardContent className="p-6 space-y-3 text-xs">
              <h3 className="text-lg font-semibold text-foreground">
                8. Measurement Framework, Risks &amp; Conclusion
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                <strong className="text-foreground">North Star Proxy:</strong> Weekly Activated &amp;
                Retained Aspirants completing ≥3 active study/quiz blocks.{" "}
                <strong className="text-foreground">Guardrails:</strong> 100% human factual review
                before publishing AI-drafted UPSC material, &lt;2% opt-in notification mute rate,
                and strict separation between synthetic benchmarks and future production measurements.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

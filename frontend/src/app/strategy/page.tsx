"use client";

import React, { useEffect, useState } from "react";
import { Compass, Download, Printer } from "lucide-react";
import { ExperimentItem, apiFetch } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";

function buildTeardownMarkdown(experiments: ExperimentItem[]): string {
  const top3 = experiments.slice(0, 3);
  const expTable = experiments
    .map(
      (e, i) =>
        `| ${i + 1} | ${e.name} | ${e.funnel_stage} | ${e.impact_score} | ${e.confidence_score} | ${e.ease_score} | **${e.ice_score}** | \`${e.status}\` |`
    )
    .join("\n");

  return `# SuperKalam Growth Teardown & 30-Day Execution Strategy
> **Independent Proof-of-Work Notice**: Prepared independently for a Growth & Marketing Internship application. Clearly separates **[Verified Observation]**, **[Strategic Hypothesis]**, and **[Synthetic Demo Projection]**. No proprietary company metrics are used or claimed.

## 1. Executive Summary
- **[Verified Observation]**: SuperKalam is a Y Combinator-backed AI-powered education platform focused on personalized UPSC preparation and active learning workflows.
- **[Strategic Hypothesis]**: India's UPSC test-prep market is saturated with 1,000+ hour passive video batches; the highest-leverage growth wedge is **diagnostic value before signup** (Readiness Assessments + rapid feedback previews) paired with low-CAC organic SEO and peer study loops.
- **[Synthetic Demo Projection]**: In our 95-day synthetic EdTech simulation, Activation and early Week-1 retention represent the highest compounding multiplier on MRR.

## 2. Product Overview
- Core value proposition: Personalized AI mentorship, daily active recall, and rapid evaluation feedback for UPSC CSE aspirants—solving slow legacy turnaround times and syllabus overwhelm.

## 3. Target Customer Personas
1. **First-Attempt College / Graduate Aspirant (21–24 yrs)**: Overwhelmed by vast UPSC syllabus; seeks structured daily schedule and reliable basics.
2. **Working Professional Aspirant (24–29 yrs)**: Time-constrained (3–4 hrs/day); needs ruthless high-yield prioritization and mobile micro-quizzes.
3. **Repeat Prelims / Mains Veteran**: Strong conceptual base; seeks rapid Mains answer evaluation, error-pattern diagnosis, and peer accountability.

## 4. UPSC Aspirant Pain Points
- Fragmented PDFs and decision fatigue on what to revise next.
- Multi-day/multi-week turnaround on traditional human answer-copy evaluation.
- High cost and isolation outside Delhi/coaching hubs, or anxiety-inducing passive lecture backlogs.

## 5. Competitor Analysis
- **Unacademy / StudyIQ / Physics Wallah**: Strong top-of-funnel YouTube media and educator-led live batches, but primarily video-first and lower per-student answer personalization.
- **Testbook**: World-class programmatic SEO + affordable Pass mock wedge, focused heavily on objective tests rather than subjective Mains mentorship.
- **Vision IAS**: Legacy premium trust (PT365, Abhyaas) with slower traditional evaluation SLAs.
- **SuperKalam Opportunity**: Own the *AI personal mentor + rapid feedback + interactive diagnostic* positioning.

## 6. Customer Journey Map
\`Discovery (YouTube / Search / Peer)\` → \`Value Teaser (Free Diagnostic / Mini-Quiz)\` → \`Registration\` → \`Day-1 Activation (7-Day Plan + First Feedback)\` → \`Habit Loop (Daily Current Affairs Quiz)\` → \`Monetization (Mains/Mentorship Plan)\` → \`Peer Referral (Scorecard Share)\`

## 7. SWOT Analysis
| Strengths | Weaknesses / Gaps (Hypothesized) |
| --- | --- |
| AI-native personalization & YC credibility; fast iteration speed | Smaller legacy YouTube distribution footprint than incumbents |
| **Opportunities** | **Threats** |
| Interactive diagnostic lead magnets, programmatic UPSC SEO, peer study loops | Incumbents adding AI wrappers; commoditized free quiz content |

## 8. AARRR Funnel Framework
- **Acquisition**: SEO concept pages, YouTube Shorts, Instagram carousels, Readiness Assessment.
- **Activation**: First diagnostic completed + 7-day personalized plan generated within 15 minutes.
- **Retention**: Ethical 5-question daily current affairs quizzes + weekly progress summaries.
- **Revenue**: Contextual preview of AI Mains feedback demonstrating clear ROI over passive courses.
- **Referral**: Shareable anonymized readiness cards and weekend Prelims cohort challenges.

## 9. Potential Acquisition Opportunities
- Programmatic SEO for core UPSC GS topics paired with embedded 3-question mini-quizzes.
- 45-second YouTube Shorts dissecting UPSC elimination traps pointing via UTM links to a free Readiness Assessment.

## 10. Activation Opportunities
- Replace generic signup gates with "Benchmark Your UPSC Readiness in 5 Minutes."
- Defer non-essential profile questions until after delivering the diagnostic scorecard.

## 11. Retention Opportunities
- Voluntary daily 5-MCQ active-recall loops (human fact-checked) and non-guilt opt-in reminders.
- Weekly subject-accuracy progress reports showing measurable syllabus mastery.

## 12. Revenue Opportunities
- Free-to-paid contextual value education after 3 free active sessions.
- Clear milestone-aligned upgrade nudges around Prelims/Mains sprint windows.

## 13. Referral Opportunities
- Study-partner diagnostic challenge links ("Compare subject readiness with your study circle").

## 14. Fifteen Proposed Growth Experiments (All Initial Status: Proposed)
| # | Experiment | Funnel Stage | I | C | E | ICE | Status |
| --- | --- | --- | :-: | :-: | :-: | :-: | --- |
${expTable}

## 15. ICE Prioritization Methodology
\`ICE = Impact (1–10) × Confidence (1–10) × Ease (1–10)\`. Balances upside potential against evidence confidence and engineering/marketing speed for a lean startup team.

## 16. Top Three Recommended Experiments
${top3
  .map(
    (e, i) =>
      `${i + 1}. **${e.name}** (ICE **${e.ice_score}**, Stage: ${e.funnel_stage}) — KPI: *${e.primary_metric}*.`
  )
  .join("\n")}

## 17. Thirty-Day Growth Roadmap (Proposed Execution Plan)
- **Week 1 (Days 1–7) — Instrumentation & Lead Magnet**: Ship Readiness Assessment prototype + event taxonomy (\`viewed -> started -> completed -> plan_requested\`) + 5 YouTube Shorts with UTM links.
- **Week 2 (Days 8–14) — Activation Sprint**: Launch friction-reduced signup + instant 7-day study plan handoff; run landing CTA A/B test.
- **Week 3 (Days 15–21) — Retention & Content Engine**: Launch human-reviewed Daily Current Affairs Quiz draft pipeline via n8n + publish first 10 programmatic SEO topic pages.
- **Week 4 (Days 22–30) — Referral & Analysis**: Roll out shareable Readiness Scorecard + evaluate A/B statistical significance + present founder sprint review.

## 18. Measurement Framework
- **North Star Proxy**: Weekly Activated & Retained Learners completing >= 3 study/quiz blocks.
- **Guardrail Metrics**: Editorial fact accuracy (100% human-reviewed), opt-in reminder mute rate (< 2%), D7 retention by acquisition channel.

## 19. Risks and Limitations
- **AI Hallucination Risk in UPSC Facts**: Mitigated via mandatory human review queue before publishing any generated quiz/SEO asset.
- **Vanity Signups**: Mitigated by optimizing for Activated Learners & D7 retention rather than raw top-of-funnel clicks.
- **Demo Data Limitation**: Metrics inside this app are synthetic projections; real baselines require live instrumentation.

## 20. Conclusion
Combining interactive diagnostic acquisition, frictionless Day-1 study planning, and ethical active-recall retention gives SuperKalam a defensible, capital-efficient growth loop that compounds product strength rather than relying on expensive paid ads.`;
}

export default function StrategyPage() {
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);

  useEffect(() => {
    apiFetch<ExperimentItem[]>("/api/experiments?sort_by=ice_score&sort_order=desc")
      .then(setExperiments)
      .catch(() => {});
  }, []);

  const markdown = buildTeardownMarkdown(experiments);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight">SuperKalam Growth Teardown &amp; Strategy</h2>
            <Badge variant="default">20-Section Founder Brief</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Concise founder-reviewable growth teardown separating verified observations, hypotheses, and synthetic projections.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadTextFile("superkalam-growth-teardown.md", markdown, "text/markdown")
            }
          >
            <Download className="h-3.5 w-3.5" /> Export Markdown
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" /> Executive Growth Teardown Report
          </CardTitle>
          <CardDescription>
            Dynamically reflects your live ICE-ranked experiment backlog ({experiments.length} experiments loaded)
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <MarkdownViewer content={markdown} />
        </CardContent>
      </Card>
    </div>
  );
}

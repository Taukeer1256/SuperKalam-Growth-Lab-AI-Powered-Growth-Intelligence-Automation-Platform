"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Database, FlaskConical, PlayCircle } from "lucide-react";
import { Badge, SlideOverDrawer } from "./primitives";

const DEMO_STEPS = [
  {
    step: "01",
    title: "Growth Overview & Top Opportunity",
    route: "/",
    summary:
      "Start with the 4 primary KPIs, multi-scale Acquisition trend chart, and the highlighted retention/funnel insight above the fold.",
  },
  {
    step: "02",
    title: "Diagnose Funnel Bottlenecks",
    route: "/funnel",
    summary:
      "Inspect exact conversion denominators across AARRR stages and test hypothetical lift in the Conversion Simulator.",
  },
  {
    step: "03",
    title: "Review Prioritized Growth Experiments",
    route: "/experiments",
    summary:
      "Browse all 21 ICE-ranked Proposed experiments (none claimed as executed) in Table or Kanban view with detail drawers.",
  },
  {
    step: "04",
    title: "Try the Zero-PII UPSC Readiness Assessment",
    route: "/assessment",
    summary:
      "Experience the public acquisition wedge: 14 balanced questions across 7 GS subjects handing off into a 7-day study plan.",
  },
  {
    step: "05",
    title: "Generate Human-Reviewed Marketing Assets",
    route: "/content-studio",
    summary:
      "Draft SEO posts, carousels, and quizzes with explicit live-AI vs template-fallback labeling and mandatory fact review.",
  },
  {
    step: "06",
    title: "Experience Multilingual Voice AI (Sarvam)",
    route: "/voice-studio",
    summary:
      "Test real-time Indian-language STT (saaras:v4), Bulbul TTS synthesis, AI Voice Mentor, code-mixed Hinglish translation, and Voice Analytics.",
  },
  {
    step: "07",
    title: "Review the 30-Day Growth Strategy",
    route: "/strategy",
    summary:
      "Read the concise 20-section founder teardown, personas, competitor positioning, and Week 1–4 execution plan.",
  },
];

export function GuidedDemoDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="GrowthLab — Guided Founder Demo"
      subtitle="Independent proof of work for SuperKalam · Under 2-minute walkthrough"
    >
      <div className="space-y-5 text-xs">
        <div className="rounded-xl border border-primary/25 bg-primary/8 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <PlayCircle className="h-4 w-4 text-primary-accent" />
            Why This Exists &amp; Business Value
          </div>
          <p className="leading-relaxed text-muted-foreground">
            Built independently for a Growth &amp; Marketing Internship application, GrowthLab turns a
            static strategy pitch into working EdTech growth infrastructure—combining diagnostic lead
            capture, cohort analytics, ICE-ranked experimentation, and content operations.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-elevated/50 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" /> Implemented
            </div>
            <p className="text-[11px] text-muted-foreground">
              22 working modules, Sarvam multilingual voice AI, 35-item UPSC quiz bank, A/B math, study plans.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-elevated/50 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <FlaskConical className="h-3.5 w-3.5 text-primary-accent" /> Proposed
            </div>
            <p className="text-[11px] text-muted-foreground">
              All 15 growth experiments start as <code>Proposed</code>; none are claimed as executed.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-elevated/50 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Database className="h-3.5 w-3.5 text-[#FBBF24]" /> Synthetic Data
            </div>
            <p className="text-[11px] text-muted-foreground">
              95-day simulated SQLite dataset (50k+ events) — zero proprietary SuperKalam numbers.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Suggested 2-Minute Tour</h3>
            <Badge variant="outline">6 Stops</Badge>
          </div>
          {DEMO_STEPS.map((item) => (
            <Link
              key={item.route}
              href={item.route}
              onClick={onClose}
              className="group flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 transition-colors hover:border-primary/40 hover:bg-elevated/60"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15 font-mono text-[11px] font-semibold text-primary-accent">
                  {item.step}
                </span>
                <div>
                  <div className="font-semibold text-foreground group-hover:text-primary-accent transition-colors">
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {item.summary}
                  </p>
                </div>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary-accent transition-colors" />
            </Link>
          ))}
        </div>
      </div>
    </SlideOverDrawer>
  );
}

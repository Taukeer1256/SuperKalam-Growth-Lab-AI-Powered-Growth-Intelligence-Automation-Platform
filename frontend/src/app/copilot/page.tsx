"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Send, Sparkles } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { CopilotIllustration } from "@/components/brand/GrowthLabLogo";
import { apiFetch } from "@/lib/api";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { GenerationModeBadge, PageHeader } from "@/components/ui/StateBanners";

const SUGGESTED_QUESTIONS = [
  "Which acquisition channel performs best?",
  "Where is the largest funnel drop-off?",
  "Why could signup conversion be declining?",
  "Which growth experiment has the highest ICE score?",
  "How can activation be improved?",
  "Generate a weekly growth report.",
  "Recommend a seven-day content campaign.",
  "How can student retention improve?",
  "What should the growth team prioritize next?",
];

interface CopilotHistoryItem {
  id: number;
  role: "user" | "assistant";
  message: string;
  evidence: {
    observations?: string[];
    hypotheses?: string[];
    [k: string]: unknown;
  };
  suggested_actions: Array<{ label: string; route: string }>;
  generation_mode: string;
  created_at: string;
}

interface CopilotResponse {
  conversation_key: string;
  reply: string;
  observations: string[];
  hypotheses: string[];
  evidence: Record<string, unknown>;
  suggested_actions: Array<{ label: string; route: string }>;
  generation_mode: string;
  history: CopilotHistoryItem[];
}

export default function CopilotPage() {
  const { toast } = useAppContext();
  const [question, setQuestion] = useState("");
  const [periodDays, setPeriodDays] = useState(30);
  const [history, setHistory] = useState<CopilotHistoryItem[]>([]);
  const [sending, setSending] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await apiFetch<CopilotHistoryItem[]>(
        "/api/copilot/history?conversation_key=default-growth-session"
      );
      setHistory(rows);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const ask = async (msgText: string) => {
    const clean = msgText.trim();
    if (!clean) return;
    setSending(true);
    setQuestion("");
    try {
      const res = await apiFetch<CopilotResponse>("/api/copilot/chat", {
        method: "POST",
        body: JSON.stringify({
          message: clean,
          conversation_key: "default-growth-session",
          period_days: periodDays,
        }),
      });
      setHistory(res.history);
    } catch (e) {
      toast({
        title: "Copilot request failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI growth copilot"
        description="Metric-grounded analyst querying SQLite datasets via controlled backend functions, separating observed data from hypotheses."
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
                {d}d window
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-4 bg-sidebar/95">
          <CardHeader className="pb-3">
            <div className="mb-2 flex items-center gap-3 rounded-2xl bg-[#39358B] p-3.5 text-white shadow-soft">
              <CopilotIllustration className="h-11 w-11 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">GrowthLab Analyst</div>
                <div className="text-[11px] text-white/75">
                  SQLite-grounded metrics · zero fabrication
                </div>
              </div>
            </div>
            <CardTitle className="flex items-center gap-2 pt-1">
              <Sparkles className="h-4 w-4 text-primary-accent" /> Prompt library
            </CardTitle>
            <CardDescription>
              Tap a starter prompt or ask your own growth question
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {SUGGESTED_QUESTIONS.map((q, idx) => {
              const cardTones = [
                "hover:bg-pastel-purple hover:border-border",
                "hover:bg-pastel-coral hover:border-border",
                "hover:bg-pastel-mint hover:border-border",
                "hover:bg-pastel-cyan hover:border-border",
              ];
              return (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => ask(q)}
                  className={`w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-xs font-medium text-foreground shadow-soft transition-all disabled:opacity-50 ${
                    cardTones[idx % cardTones.length]
                  }`}
                >
                  {q}
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 flex flex-col min-h-[600px] bg-surface">
          <CardHeader className="border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-primary-accent" /> Growth analyst thread
              </CardTitle>
              <Badge variant="default">Evidence-Grounded Mode</Badge>
            </div>
            <CardDescription>
              Distinguishes observed synthetic telemetry from proposed experiments.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto space-y-4 p-5 max-h-[540px]">
            {history.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border bg-elevated/60 p-8 text-center text-xs text-muted-foreground">
                Select a prompt on the left or ask any growth question below to inspect synthetic metrics, bottlenecks, and ICE priorities.
              </div>
            )}

            {history.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl border p-4 text-sm ${
                  m.role === "user"
                    ? "ml-auto max-w-xl border-border bg-pastel-purple"
                    : "border-border bg-elevated shadow-soft"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {m.role === "user" ? "Growth Lead (You)" : "GrowthLab Copilot"}
                  </span>
                  {m.role === "assistant" && <GenerationModeBadge mode={m.generation_mode} />}
                </div>

                {m.role === "user" ? (
                  <p className="text-xs text-foreground">{m.message}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownViewer content={m.message} />

                    {m.evidence?.observations && m.evidence.observations.length > 0 && (
                      <div className="rounded-xl border border-border bg-pastel-mint p-3 text-[11px] text-foreground/85">
                        <span className="font-semibold text-[#1D8E71] dark:text-[#45CDB0]">
                          Observed Data:{" "}
                        </span>
                        {m.evidence.observations.join(" | ")}
                      </div>
                    )}

                    {m.suggested_actions && m.suggested_actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {m.suggested_actions.map((act, idx) => (
                          <Link
                            key={idx}
                            href={act.route}
                            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-foreground shadow-soft hover:border-primary/30 hover:text-primary-accent"
                          >
                            {act.label} <ArrowRight className="h-3 w-3" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-elevated/60 px-4 py-3 text-xs text-muted-foreground">
                <span className="flex gap-1">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral delay-75" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint delay-150" />
                </span>
                Querying SQLite growth analytics &amp; cohorts...
              </div>
            )}
          </CardContent>

          <div className="p-4 pt-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(question);
              }}
              className="flex gap-2 rounded-2xl border border-border bg-surface p-2 shadow-soft"
            >
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about channels, funnel drop-off, retention, ICE experiments, or weekly report..."
                disabled={sending}
                className="border-0 bg-transparent focus-visible:ring-0"
              />
              <Button type="submit" disabled={sending || !question.trim()}>
                <Send className="h-4 w-4" />
                {sending ? "Analyzing..." : "Ask"}
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}

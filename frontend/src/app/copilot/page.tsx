"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Send, Sparkles } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { apiFetch } from "@/lib/api";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { GenerationModeBadge, SyntheticDataBanner } from "@/components/ui/StateBanners";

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
      <SyntheticDataBanner
        title="Grounded AI Growth Copilot"
        subtitle="Queries structured SQLite metrics via controlled backend functions, separating observed synthetic data from proposed hypotheses."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Suggested Prompts */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Analyst Prompt Library
            </CardTitle>
            <CardDescription>
              Click any strategic question to run grounded SQLite metric analysis
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex gap-2 pb-2">
              {[7, 30, 90].map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={periodDays === d ? "default" : "outline"}
                  onClick={() => setPeriodDays(d)}
                  className="flex-1"
                >
                  {d}d window
                </Button>
              ))}
            </div>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => ask(q)}
                className="w-full rounded-lg border bg-muted/25 px-3 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-primary/10 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Conversation Panel */}
        <Card className="lg:col-span-8 flex flex-col min-h-[600px]">
          <CardHeader className="border-b">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-primary" /> Growth Analyst Thread
              </CardTitle>
              <Badge variant="outline">Evidence-Grounded Mode</Badge>
            </div>
            <CardDescription>
              Never fabricates unavailable metrics; distinguishes observations from proposed experiments.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto space-y-4 p-4 pb-6">
            {history.length === 0 && (
              <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                Select a prompt on the left or ask any growth question below to inspect synthetic metrics, bottlenecks, and ICE priorities.
              </div>
            )}

            {history.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-4 text-sm ${
                  m.role === "user"
                    ? "ml-auto max-w-xl border-primary/30 bg-primary/10"
                    : "bg-card"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {m.role === "user" ? "Growth Lead (You)" : "SuperKalam Growth Copilot"}
                  </span>
                  {m.role === "assistant" && <GenerationModeBadge mode={m.generation_mode} />}
                </div>

                {m.role === "user" ? (
                  <p className="text-xs">{m.message}</p>
                ) : (
                  <div className="space-y-3">
                    <MarkdownViewer content={m.message} />

                    {m.evidence?.observations && m.evidence.observations.length > 0 && (
                      <div className="rounded-lg bg-muted/40 p-2.5 text-[11px]">
                        <span className="font-semibold text-emerald-500">Observed Data: </span>
                        {m.evidence.observations.join(" | ")}
                      </div>
                    )}

                    {m.suggested_actions && m.suggested_actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {m.suggested_actions.map((act, idx) => (
                          <Link
                            key={idx}
                            href={act.route}
                            className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2.5 py-1 text-[11px] font-medium hover:bg-primary/15 hover:text-primary"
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
          </CardContent>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="flex gap-2 border-t p-3"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about channels, funnel drop-off, retention, ICE experiments, or weekly report..."
              disabled={sending}
            />
            <Button type="submit" disabled={sending || !question.trim()}>
              <Send className="h-4 w-4" />
              {sending ? "Analyzing..." : "Ask"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

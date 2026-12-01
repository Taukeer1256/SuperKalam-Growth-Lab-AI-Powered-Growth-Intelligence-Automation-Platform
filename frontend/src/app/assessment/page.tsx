"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  LineChart,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useAppContext } from "@/components/providers";
import { apiFetch } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";

interface QuestionItem {
  id: number;
  topic: string;
  difficulty: string;
  question_text: string;
  options: string[];
}

interface StartResponse {
  assessment_token: string;
  target_exam: string;
  total_questions: number;
  questions: QuestionItem[];
  methodology_note: string;
  disclaimer: string;
}

interface AssessmentResult {
  assessment_token: string;
  target_exam: string;
  total_questions: number;
  correct_count: number;
  score_percentage: number;
  topic_breakdown: Array<{
    topic: string;
    attempted: number;
    correct: number;
    total: number;
    accuracy_pct: number;
    status: string;
  }>;
  strengths: string[];
  improvement_areas: string[];
  recommendations: string[];
  answers_detail: Array<{
    question_id: number;
    topic: string;
    question_text: string;
    options: string[];
    selected_index: number;
    correct_index: number;
    is_correct: boolean;
    explanation: string;
    source_note: string;
  }>;
  disclaimer: string;
  completed_at: string;
}

interface FunnelTelemetry {
  counts: {
    assessment_viewed: number;
    assessment_started: number;
    assessment_completed: number;
    study_plan_requested: number;
    cta_clicked: number;
  };
  start_rate_pct: number;
  completion_rate_pct: number;
  study_plan_conversion_pct: number;
  cta_click_rate_pct: number;
}

export default function AssessmentPage() {
  const { toast } = useAppContext();
  const [stage, setStage] = useState<"landing" | "quiz" | "results">("landing");
  const [sessionData, setSessionData] = useState<StartResponse | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [funnel, setFunnel] = useState<FunnelTelemetry | null>(null);
  const [loading, setLoading] = useState(false);

  const loadFunnel = useCallback(async () => {
    try {
      const f = await apiFetch<FunnelTelemetry>("/api/assessment/funnel");
      setFunnel(f);
    } catch {
      // ignore
    }
  }, []);

  const logDemoEvent = useCallback(async (eventName: string, props: Record<string, unknown> = {}) => {
    try {
      await apiFetch("/api/events", {
        method: "POST",
        body: JSON.stringify({
          event_name: eventName,
          event_category: "assessment_funnel",
          channel_slug: "direct",
          properties: props,
        }),
      });
      loadFunnel();
    } catch {
      // non-blocking telemetry
    }
  }, [loadFunnel]);

  useEffect(() => {
    loadFunnel();
    logDemoEvent("assessment_viewed");
  }, [loadFunnel, logDemoEvent]);

  const startQuiz = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<StartResponse>("/api/assessment/start", {
        method: "POST",
        body: JSON.stringify({ target_exam: "UPSC CSE Prelims", question_count: 14 }),
      });
      setSessionData(res);
      setAnswers({});
      setCurrentIdx(0);
      setStage("quiz");
      loadFunnel();
    } catch (err) {
      toast({
        title: "Could not start assessment",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const submitQuiz = async () => {
    if (!sessionData) return;
    setLoading(true);
    try {
      const payload = {
        assessment_token: sessionData.assessment_token,
        answers: sessionData.questions.map((q) => ({
          question_id: q.id,
          selected_index: answers[q.id] ?? -1,
        })),
      };
      const res = await apiFetch<AssessmentResult>("/api/assessment/submit", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResult(res);
      setStage("results");
      loadFunnel();
      toast({ title: "Diagnostic complete", description: `Score: ${res.score_percentage}%` });
    } catch (err) {
      toast({
        title: "Submission failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const weakTopicNames =
    result?.topic_breakdown
      .filter((t) => t.accuracy_pct < 60)
      .map((t) => t.topic)
      .slice(0, 3) || [];

  const downloadResultsMd = () => {
    if (!result) return;
    const md = [
      `# UPSC Readiness Diagnostic Report (${result.target_exam})`,
      `Score: ${result.correct_count}/${result.total_questions} (${result.score_percentage}%)`,
      "",
      `> ${result.disclaimer}`,
      "",
      "## Topic Breakdown",
      ...result.topic_breakdown.map(
        (t) => `- **${t.topic}**: ${t.correct}/${t.total} (${t.accuracy_pct}%) — ${t.status}`
      ),
      "",
      "## Recommendations",
      ...result.recommendations.map((r) => `- ${r}`),
    ].join("\n");
    downloadTextFile("upsc-readiness-report.md", md, "text/markdown");
  };

  return (
    <div className="space-y-6">
      {/* Public-Facing Acquisition Prototype Header */}
      {stage === "landing" && (
        <div className="space-y-6">
          <Card className="overflow-hidden border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card">
            <CardContent className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">Public Acquisition Prototype</Badge>
                <Badge variant="warning">Zero PII Required</Badge>
              </div>
              <div className="max-w-3xl space-y-3">
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Benchmark Your UPSC Prelims Readiness in 5 Minutes
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Take a balanced 14-question diagnostic across Indian Polity, History, Geography,
                  Economy, Environment, Science &amp; Tech, and Current Affairs—get instant topic-level
                  clarity and a tailored 7-day revision plan.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border bg-card/80 p-3.5 text-xs">
                  <div className="font-semibold">1. Balanced Syllabus Sampling</div>
                  <p className="mt-1 text-muted-foreground">
                    2 questions sampled randomly from each of the 7 core UPSC GS domains (35-item bank).
                  </p>
                </div>
                <div className="rounded-xl border bg-card/80 p-3.5 text-xs">
                  <div className="font-semibold">2. Instant Explanations</div>
                  <p className="mt-1 text-muted-foreground">
                    Every answer includes conceptual breakdowns and source references to fix blind spots immediately.
                  </p>
                </div>
                <div className="rounded-xl border bg-card/80 p-3.5 text-xs">
                  <div className="font-semibold">3. Direct Study Plan Handoff</div>
                  <p className="mt-1 text-muted-foreground">
                    Convert weak topics into an editable 7-day study schedule in one click without signup walls.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={startQuiz} disabled={loading}>
                  <Play className="h-4 w-4" />
                  {loading ? "Preparing Diagnostic..." : "Start Free Readiness Assessment"}
                </Button>
                <div className="text-xs text-muted-foreground">
                  No email, phone number, or login required.
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                <span>
                  <strong>How Results Are Calculated &amp; Disclaimer:</strong> Topic accuracy is computed as{" "}
                  <code>correct / questions_in_topic</code> (no negative marking). This diagnostic guides self-study
                  prioritization only and <strong>does NOT predict actual UPSC CSE scores or ranks</strong>.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quiz Runner */}
      {stage === "quiz" && sessionData && (
        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="default">
                  Question {currentIdx + 1} / {sessionData.total_questions}
                </Badge>
                <Badge variant="secondary">{sessionData.questions[currentIdx].topic}</Badge>
                <Badge variant="outline">{sessionData.questions[currentIdx].difficulty}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                Answered: {Object.keys(answers).length} / {sessionData.total_questions}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${((currentIdx + 1) / sessionData.total_questions) * 100}%`,
                }}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-6">
            <h3 className="text-base font-semibold leading-relaxed">
              {sessionData.questions[currentIdx].question_text}
            </h3>

            <div className="space-y-2.5">
              {sessionData.questions[currentIdx].options.map((opt, idx) => {
                const qid = sessionData.questions[currentIdx].id;
                const isSelected = answers[qid] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [qid]: idx }))}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/12 font-medium text-foreground"
                        : "hover:bg-muted/60 text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        isSelected ? "border-primary bg-primary text-primary-foreground" : ""
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <Button
                variant="outline"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
              >
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>

              <div className="flex flex-wrap gap-1.5">
                {sessionData.questions.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-7 w-7 rounded-md text-xs font-medium border ${
                      idx === currentIdx
                        ? "border-primary bg-primary text-primary-foreground"
                        : answers[q.id] !== undefined
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              {currentIdx < sessionData.total_questions - 1 ? (
                <Button onClick={() => setCurrentIdx((i) => i + 1)}>
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={submitQuiz} disabled={loading}>
                  <CheckCircle2 className="h-4 w-4" />
                  {loading ? "Scoring..." : "Submit Assessment"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results View */}
      {stage === "results" && result && (
        <div className="space-y-5">
          <Card className="border-emerald-500/30">
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge variant="success">Diagnostic Complete</Badge>
                  <h2 className="mt-2 text-2xl font-bold">
                    Readiness Score: {result.score_percentage}% ({result.correct_count}/{result.total_questions})
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">{result.disclaimer}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={downloadResultsMd}>
                    <Download className="h-3.5 w-3.5" /> Download Results
                  </Button>
                  <Link
                    href={`/study-plan?score=${result.score_percentage}&weak=${encodeURIComponent(
                      weakTopicNames.join(",")
                    )}`}
                    onClick={() =>
                      logDemoEvent("study_plan_requested", { score: result.score_percentage })
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Generate 7-Day Study Plan
                  </Link>
                  <a
                    href="https://superkalam.com"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => logDemoEvent("cta_clicked", { destination: "superkalam" })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                  >
                    Explore SuperKalam <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 pt-2">
                <div className="rounded-xl border bg-emerald-500/10 p-3.5 text-xs">
                  <div className="font-semibold text-emerald-500 flex items-center gap-1.5">
                    <Award className="h-4 w-4" /> Strengths
                  </div>
                  <ul className="mt-2 space-y-1">
                    {result.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border bg-amber-500/10 p-3.5 text-xs">
                  <div className="font-semibold text-amber-500 flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4" /> Focus Areas
                  </div>
                  <ul className="mt-2 space-y-1">
                    {result.improvement_areas.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border bg-muted/40 p-3.5 text-xs">
                  <div className="font-semibold">Next Actions</div>
                  <ul className="mt-2 space-y-1 text-muted-foreground">
                    {result.recommendations.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Topic-Wise Breakdown</CardTitle>
              <CardDescription>Accuracy across all 7 syllabus subjects</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {result.topic_breakdown.map((t) => (
                <div key={t.topic} className="rounded-xl border p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{t.topic}</span>
                    <Badge
                      variant={
                        t.status === "Strong"
                          ? "success"
                          : t.status === "Developing"
                          ? "warning"
                          : "destructive"
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                  <div className="mt-2 text-lg font-bold">
                    {t.correct}/{t.total} ({t.accuracy_pct.toFixed(0)}%)
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Question-by-Question Review &amp; Explanations</CardTitle>
                <CardDescription>Verified rationales for immediate conceptual reinforcement</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setStage("landing")}>
                Retake New Sample
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {result.answers_detail.map((a, idx) => (
                <div key={a.question_id} className="rounded-xl border p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      Q{idx + 1}. [{a.topic}] {a.question_text}
                    </span>
                    <Badge variant={a.is_correct ? "success" : "destructive"}>
                      {a.is_correct ? "Correct" : "Incorrect"}
                    </Badge>
                  </div>
                  <div className="text-muted-foreground">
                    Your answer:{" "}
                    <strong>
                      {a.selected_index >= 0 ? a.options[a.selected_index] : "Skipped"}
                    </strong>{" "}
                    · Correct answer: <strong>{a.options[a.correct_index]}</strong>
                  </div>
                  <p className="rounded-lg bg-muted/50 p-2.5 text-muted-foreground leading-relaxed">
                    {a.explanation} <span className="italic">({a.source_note})</span>
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Acquisition & Activation Experiment Telemetry Inspector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="h-4 w-4 text-primary" /> Growth Experiment View: How This Diagnostic Drives Acquisition &amp; Activation
          </CardTitle>
          <CardDescription>
            Live anonymous demonstration events tracked in local SQLite (
            <code>assessment_viewed</code> → <code>started</code> → <code>completed</code> →{" "}
            <code>study_plan_requested</code> → <code>cta_clicked</code>)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {funnel ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">Viewed</div>
                <div className="mt-1 text-xl font-bold">{funnel.counts.assessment_viewed}</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">Started</div>
                <div className="mt-1 text-xl font-bold">{funnel.counts.assessment_started}</div>
                <div className="text-[11px] text-emerald-500">{funnel.start_rate_pct}% start rate</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">Completed</div>
                <div className="mt-1 text-xl font-bold">{funnel.counts.assessment_completed}</div>
                <div className="text-[11px] text-emerald-500">{funnel.completion_rate_pct}% completion</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">Plan Requested</div>
                <div className="mt-1 text-xl font-bold">{funnel.counts.study_plan_requested}</div>
                <div className="text-[11px] text-primary">{funnel.study_plan_conversion_pct}% of completers</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">CTA Clicked</div>
                <div className="mt-1 text-xl font-bold">{funnel.counts.cta_clicked}</div>
                <div className="text-[11px] text-primary">{funnel.cta_click_rate_pct}% of completers</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">Loading telemetry...</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

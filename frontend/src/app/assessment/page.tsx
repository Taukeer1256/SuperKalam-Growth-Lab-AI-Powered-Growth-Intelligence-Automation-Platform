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
  Languages,
  LineChart,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
} from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import { useAppContext } from "@/components/providers";
import { EducationIllustration } from "@/components/brand/GrowthLabLogo";
import { SynthesizeResponse, TranslateResponse, apiFetch, getVoiceSessionId } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CollapsibleSection,
} from "@/components/ui/primitives";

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

const TOPICS_COVERED = [
  "Indian Polity",
  "History",
  "Geography",
  "Economy",
  "Environment",
  "Science & Technology",
  "Current Affairs",
];

export default function AssessmentPage() {
  const { toast } = useAppContext();
  const { status: voiceStatus, languages } = useVoiceConfig();
  const [stage, setStage] = useState<"landing" | "quiz" | "results">("landing");
  const [sessionData, setSessionData] = useState<StartResponse | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [funnel, setFunnel] = useState<FunnelTelemetry | null>(null);
  const [loading, setLoading] = useState(false);

  // Voice & localization assistance state (never alters deterministic MCQ scoring)
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [localizedQ, setLocalizedQ] = useState<Record<number, { question: string; options: string[] }>>({});
  const [questionAudio, setQuestionAudio] = useState<Record<number, { tts: SynthesizeResponse; text: string }>>({});
  const [spokenNoteByQ, setSpokenNoteByQ] = useState<Record<number, string>>({});
  const [voiceBusyQ, setVoiceBusyQ] = useState<number | null>(null);
  const [explanationAudio, setExplanationAudio] = useState<Record<number, { tts: SynthesizeResponse; text: string }>>({});

  const loadFunnel = useCallback(async () => {
    try {
      const f = await apiFetch<FunnelTelemetry>("/api/assessment/funnel");
      setFunnel(f);
    } catch {
      // ignore
    }
  }, []);

  const logDemoEvent = useCallback(
    async (eventName: string, props: Record<string, unknown> = {}) => {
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
    },
    [loadFunnel]
  );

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
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Standalone Acquisition Prototype Landing */}
      {stage === "landing" && (
        <Card className="overflow-hidden border-border bg-gradient-to-br from-pastel-purple via-surface to-pastel-coral">
          <CardContent className="p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-4 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">Free Diagnostic Lead Magnet</Badge>
                  <Badge variant="success">Zero Email or Login Required</Badge>
                </div>

                <h2 className="text-[28px] leading-[1.15] font-semibold tracking-tight text-primary dark:text-foreground sm:text-[34px]">
                  Benchmark Your UPSC Prelims Readiness in 5 Minutes
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  Stop guessing which GS subjects need revision. Take a balanced 14-question diagnostic,
                  review clear concept explanations, and convert blind spots into an editable 7-day
                  study schedule.
                </p>
              </div>
              <EducationIllustration className="h-20 w-20 shrink-0 shadow-soft rounded-2xl" />
            </div>

            {/* Topic Coverage Chips */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">
                Balanced coverage across 7 core UPSC syllabus subjects:
              </div>
              <div className="flex flex-wrap gap-2">
                {TOPICS_COVERED.map((t, i) => (
                  <Badge
                    key={t}
                    variant={
                      i % 3 === 0 ? "default" : i % 3 === 1 ? "coral" : "success"
                    }
                  >
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-surface p-4 text-xs shadow-soft space-y-1">
                <div className="font-semibold text-foreground">14 Balanced Questions</div>
                <p className="text-muted-foreground leading-relaxed">
                  2 items randomly sampled per subject from a 35-question verified sample bank.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface p-4 text-xs shadow-soft space-y-1">
                <div className="font-semibold text-foreground">Instant Topic Score</div>
                <p className="text-muted-foreground leading-relaxed">
                  See strong subjects vs. priority focus areas immediately with full answer keys.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface p-4 text-xs shadow-soft space-y-1">
                <div className="font-semibold text-foreground">7-Day Plan Handoff</div>
                <p className="text-muted-foreground leading-relaxed">
                  Carry weak topics straight into the adaptive Study Plan Generator in one click.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Button size="lg" variant="coral" onClick={startQuiz} disabled={loading}>
                <Play className="h-4 w-4" />
                {loading ? "Preparing Assessment..." : "Start Free Readiness Assessment"}
              </Button>
              <span className="text-xs text-muted-foreground">
                Takes ~5 minutes · Instant downloadable scorecard
              </span>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-yellow/40 bg-pastel-yellow p-3.5 text-[11px] text-foreground/85">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#B8840E] mt-0.5" />
              <span>
                <strong className="text-foreground">Calculation &amp; Scope Disclaimer:</strong>{" "}
                Subject accuracy equals <code>correct / questions_in_topic</code> (no negative
                marking). Built for self-study guidance only—it{" "}
                <strong className="text-foreground">
                  does not predict actual UPSC Civil Services Examination performance or ranks
                </strong>
                .
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clean Interactive Question Runner */}
      {stage === "quiz" && sessionData && (
        <Card>
          <CardHeader className="border-b border-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="default" className="tabular-nums">
                  Question {currentIdx + 1} / {sessionData.total_questions}
                </Badge>
                <Badge variant="secondary">{sessionData.questions[currentIdx].topic}</Badge>
                <Badge variant="outline">{sessionData.questions[currentIdx].difficulty}</Badge>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                Answered: {Object.keys(answers).length} / {sessionData.total_questions}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-pastel-coral">
              <div
                className="h-full rounded-full bg-coral transition-all duration-200"
                style={{
                  width: `${((currentIdx + 1) / sessionData.total_questions) * 100}%`,
                }}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {/* Non-destructive Multilingual Voice & Translation Assistant */}
            <div className="rounded-xl border border-border bg-elevated p-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="w-64">
                  <LanguageSelector
                    id="quiz-voice-lang"
                    value={voiceLang}
                    onChange={setVoiceLang}
                    languages={languages}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={voiceBusyQ === sessionData.questions[currentIdx].id}
                    onClick={async () => {
                      const q = sessionData.questions[currentIdx];
                      setVoiceBusyQ(q.id);
                      try {
                        if (voiceLang === "en-IN") {
                          setLocalizedQ((p) => ({
                            ...p,
                            [q.id]: { question: q.question_text, options: q.options },
                          }));
                          return;
                        }
                        const qTr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                          method: "POST",
                          body: JSON.stringify({
                            text: q.question_text,
                            source_language_code: "en-IN",
                            target_language_code: voiceLang,
                            style: "formal",
                            session_id: getVoiceSessionId(),
                          }),
                        });
                        const joinedOpts = q.options.map((o, idx) => `${idx + 1}) ${o}`).join(" || ");
                        const optTr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                          method: "POST",
                          body: JSON.stringify({
                            text: joinedOpts,
                            source_language_code: "en-IN",
                            target_language_code: voiceLang,
                            style: "formal",
                            session_id: getVoiceSessionId(),
                          }),
                        });
                        const splitOpts = optTr.translated_text
                          .split("||")
                          .map((s) => s.replace(/^\d+\)\s*/, "").trim());
                        setLocalizedQ((p) => ({
                          ...p,
                          [q.id]: {
                            question: qTr.translated_text,
                            options: splitOpts.length === q.options.length ? splitOpts : q.options,
                          },
                        }));
                      } catch (err) {
                        toast({
                          title: "Translation failed",
                          description: err instanceof Error ? err.message : "Error",
                          variant: "error",
                        });
                      } finally {
                        setVoiceBusyQ(null);
                      }
                    }}
                  >
                    <Languages className="h-3.5 w-3.5" /> Translate Q &amp; Options
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={voiceBusyQ === sessionData.questions[currentIdx].id}
                    onClick={async () => {
                      const q = sessionData.questions[currentIdx];
                      const ttsTarget = languages.find((l) => l.code === voiceLang)?.tts_supported
                        ? voiceLang
                        : "en-IN";
                      setVoiceBusyQ(q.id);
                      try {
                        const loc = localizedQ[q.id];
                        let speakText =
                          ttsTarget !== "en-IN" && loc
                            ? loc.question
                            : q.question_text;
                        if (ttsTarget !== "en-IN" && !loc) {
                          const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                            method: "POST",
                            body: JSON.stringify({
                              text: q.question_text,
                              source_language_code: "en-IN",
                              target_language_code: ttsTarget,
                              style: "formal",
                              session_id: getVoiceSessionId(),
                            }),
                          });
                          speakText = tr.translated_text || q.question_text;
                        }
                        const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
                          method: "POST",
                          body: JSON.stringify({
                            text: speakText,
                            language_code: ttsTarget,
                            speaker: "ishita",
                            feature_area: "upsc_assessment",
                            session_id: getVoiceSessionId(),
                          }),
                        });
                        setQuestionAudio((p) => ({ ...p, [q.id]: { tts, text: speakText } }));
                      } catch (err) {
                        toast({
                          title: "Audio narration failed",
                          description: err instanceof Error ? err.message : "Error",
                          variant: "error",
                        });
                      } finally {
                        setVoiceBusyQ(null);
                      }
                    }}
                  >
                    {voiceBusyQ === sessionData.questions[currentIdx].id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>Listen Question</span>
                  </Button>
                </div>
              </div>

              {questionAudio[sessionData.questions[currentIdx].id] && (
                <VoiceAudioPlayer
                  audioBase64={questionAudio[sessionData.questions[currentIdx].id].tts.audio_base64}
                  mimeType={questionAudio[sessionData.questions[currentIdx].id].tts.audio_mime_type}
                  fallbackText={questionAudio[sessionData.questions[currentIdx].id].text}
                  languageCode={questionAudio[sessionData.questions[currentIdx].id].tts.language_code}
                  providerMode={questionAudio[sessionData.questions[currentIdx].id].tts.provider_mode}
                  durationSeconds={questionAudio[sessionData.questions[currentIdx].id].tts.duration_seconds}
                  compact
                  featureArea="upsc_assessment"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-semibold leading-relaxed text-foreground">
                {sessionData.questions[currentIdx].question_text}
              </h3>
              {localizedQ[sessionData.questions[currentIdx].id] && (
                <p className="rounded-xl border border-primary/20 bg-pastel-purple px-3 py-2 text-sm text-foreground">
                  {localizedQ[sessionData.questions[currentIdx].id].question}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {sessionData.questions[currentIdx].options.map((opt, idx) => {
                const qid = sessionData.questions[currentIdx].id;
                const isSelected = answers[qid] === idx;
                const translatedOpt = localizedQ[qid]?.options?.[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [qid]: idx }))}
                    className={`flex w-full items-center gap-3.5 rounded-xl border p-4 text-left text-sm transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/12 font-medium text-foreground"
                        : "border-border bg-elevated/30 text-muted-foreground hover:bg-elevated hover:text-foreground"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        isSelected
                          ? "border-primary bg-primary text-white"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug">
                      {opt}
                      {translatedOpt && translatedOpt !== opt && (
                        <span className="mt-0.5 block text-xs text-primary-accent">{translatedOpt}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <CollapsibleSection title="Optional: Spoken recall practice (non-graded · confirm MCQ choice explicitly above)">
              <div className="space-y-2">
                <VoiceRecorder
                  compact
                  languageCode={voiceLang}
                  mode="codemix"
                  sarvamAvailable={voiceStatus?.provider_mode === "sarvam_live"}
                  buttonLabel="Record your reasoning aloud"
                  onTranscribed={(r) => {
                    const qid = sessionData.questions[currentIdx].id;
                    if (r.transcript) {
                      setSpokenNoteByQ((p) => ({ ...p, [qid]: r.transcript }));
                    }
                  }}
                />
                {spokenNoteByQ[sessionData.questions[currentIdx].id] && (
                  <div className="rounded-lg border border-border bg-surface p-2.5 text-xs text-foreground">
                    <strong>Spoken Practice Transcript: </strong>
                    {spokenNoteByQ[sessionData.questions[currentIdx].id]}
                  </div>
                )}
              </div>
            </CollapsibleSection>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <Button
                variant="outline"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
              >
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>

              <div className="flex flex-wrap justify-center gap-1.5">
                {sessionData.questions.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-7 w-7 rounded-md text-xs font-medium border tabular-nums transition-colors ${
                      idx === currentIdx
                        ? "border-primary bg-primary text-white"
                        : answers[q.id] !== undefined
                        ? "border-mint/50 bg-pastel-mint text-[#1D8E71]"
                        : "border-border text-muted-foreground hover:bg-elevated"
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
                <Button variant="coral" onClick={submitQuiz} disabled={loading}>
                  <CheckCircle2 className="h-4 w-4" />
                  {loading ? "Scoring..." : "Submit Assessment"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results & Study Plan Handoff */}
      {stage === "results" && result && (
        <div className="space-y-5">
          <Card className="border-mint/35">
            <CardContent className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge variant="success">Diagnostic Complete</Badge>
                  <h2 className="mt-2 text-2xl font-semibold tabular-nums">
                    Readiness Score: {result.score_percentage}% ({result.correct_count}/
                    {result.total_questions})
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
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-coral px-3.5 text-xs font-semibold text-white shadow-soft hover:brightness-95"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Generate 7-Day Study Plan
                  </Link>
                  <a
                    href="https://superkalam.com"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => logDemoEvent("cta_clicked", { destination: "superkalam" })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium hover:bg-elevated"
                  >
                    Explore SuperKalam <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-border bg-pastel-mint p-4 text-xs">
                  <div className="font-semibold text-[#1D8E71] dark:text-[#45CDB0] flex items-center gap-1.5">
                    <Award className="h-4 w-4" /> Strengths
                  </div>
                  <ul className="mt-2 space-y-1 text-foreground/85">
                    {result.strengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-border bg-pastel-yellow p-4 text-xs">
                  <div className="font-semibold text-[#9B6E09] dark:text-[#F8CD59] flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4" /> Improvement Areas
                  </div>
                  <ul className="mt-2 space-y-1 text-foreground/85">
                    {result.improvement_areas.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-border bg-pastel-purple p-4 text-xs">
                  <div className="font-semibold text-primary-accent">Recommended Study Focus</div>
                  <ul className="mt-2 space-y-1 text-foreground/85">
                    {result.recommendations.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Topic-wise accuracy</CardTitle>
              <CardDescription>Balanced performance across all 7 syllabus domains</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {result.topic_breakdown.map((t) => (
                <div key={t.topic} className="rounded-lg border border-border bg-elevated/30 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground truncate">{t.topic}</span>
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
                  <div className="mt-2 text-lg font-semibold tabular-nums">
                    {t.correct}/{t.total} ({t.accuracy_pct.toFixed(0)}%)
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Answer review &amp; concept explanations</CardTitle>
                <CardDescription>Source-referenced rationales for each question</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setStage("landing")}>
                Take New Sample
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {result.answers_detail.map((a, idx) => (
                <div key={a.question_id} className="rounded-xl border border-border p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      Q{idx + 1}. [{a.topic}] {a.question_text}
                    </span>
                    <Badge variant={a.is_correct ? "success" : "destructive"}>
                      {a.is_correct ? "Correct" : "Incorrect"}
                    </Badge>
                  </div>
                  <div className="text-muted-foreground">
                    Your answer:{" "}
                    <strong className="text-foreground">
                      {a.selected_index >= 0 ? a.options[a.selected_index] : "Skipped"}
                    </strong>{" "}
                    · Correct answer:{" "}
                    <strong className="text-foreground">{a.options[a.correct_index]}</strong>
                  </div>
                  <p className="rounded-lg bg-elevated/50 p-3 text-muted-foreground leading-relaxed">
                    {a.explanation} <span className="italic">({a.source_note})</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={voiceBusyQ === a.question_id}
                      onClick={async () => {
                        const ttsLang = languages.find((l) => l.code === voiceLang)?.tts_supported
                          ? voiceLang
                          : "en-IN";
                        setVoiceBusyQ(a.question_id);
                        try {
                          let text = a.explanation;
                          if (ttsLang !== "en-IN") {
                            const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                              method: "POST",
                              body: JSON.stringify({
                                text: a.explanation,
                                source_language_code: "en-IN",
                                target_language_code: ttsLang,
                                style: "formal",
                                session_id: getVoiceSessionId(),
                              }),
                            });
                            text = tr.translated_text || a.explanation;
                          }
                          const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
                            method: "POST",
                            body: JSON.stringify({
                              text,
                              language_code: ttsLang,
                              speaker: "priya",
                              feature_area: "upsc_assessment_review",
                              session_id: getVoiceSessionId(),
                            }),
                          });
                          setExplanationAudio((p) => ({ ...p, [a.question_id]: { tts, text } }));
                        } catch (err) {
                          toast({
                            title: "Explanation audio failed",
                            description: err instanceof Error ? err.message : "Error",
                            variant: "error",
                          });
                        } finally {
                          setVoiceBusyQ(null);
                        }
                      }}
                    >
                      {voiceBusyQ === a.question_id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                      <span>Listen Explanation ({voiceLang})</span>
                    </Button>
                  </div>
                  {explanationAudio[a.question_id] && (
                    <VoiceAudioPlayer
                      audioBase64={explanationAudio[a.question_id].tts.audio_base64}
                      mimeType={explanationAudio[a.question_id].tts.audio_mime_type}
                      fallbackText={explanationAudio[a.question_id].text}
                      languageCode={explanationAudio[a.question_id].tts.language_code}
                      providerMode={explanationAudio[a.question_id].tts.provider_mode}
                      durationSeconds={explanationAudio[a.question_id].tts.duration_seconds}
                      compact
                      featureArea="upsc_assessment_review"
                    />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Expandable Growth Experiment Telemetry Inspector */}
      <CollapsibleSection
        title="Growth experiment view: live acquisition funnel telemetry"
        subtitle={
          funnel
            ? `${funnel.counts.assessment_viewed} views · ${funnel.completion_rate_pct}% completion`
            : "Loading funnel events"
        }
        defaultOpen
      >
        {funnel ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <LineChart className="h-3.5 w-3.5 text-primary-accent" />
              <span>
                Anonymous demonstration events recorded locally: <code>assessment_viewed</code> →{" "}
                <code>started</code> → <code>completed</code> → <code>study_plan_requested</code> →{" "}
                <code>cta_clicked</code>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="text-muted-foreground">Viewed</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {funnel.counts.assessment_viewed}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="text-muted-foreground">Started</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {funnel.counts.assessment_started}
                </div>
                <div className="text-[11px] text-success font-medium tabular-nums">
                  {funnel.start_rate_pct}% start rate
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="text-muted-foreground">Completed</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {funnel.counts.assessment_completed}
                </div>
                <div className="text-[11px] text-success font-medium tabular-nums">
                  {funnel.completion_rate_pct}% completion
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="text-muted-foreground">Plan Requested</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {funnel.counts.study_plan_requested}
                </div>
                <div className="text-[11px] text-primary-accent tabular-nums">
                  {funnel.study_plan_conversion_pct}% of completers
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="text-muted-foreground">CTA Clicked</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {funnel.counts.cta_clicked}
                </div>
                <div className="text-[11px] text-primary-accent tabular-nums">
                  {funnel.cta_click_rate_pct}% of completers
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">Loading telemetry...</div>
        )}
      </CollapsibleSection>
    </div>
  );
}

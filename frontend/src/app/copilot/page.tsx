"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Loader2, Send, Sparkles, Volume2 } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import { useAppContext } from "@/components/providers";
import { CopilotIllustration } from "@/components/brand/GrowthLabLogo";
import { SynthesizeResponse, TranslateResponse, apiFetch, getVoiceSessionId } from "@/lib/api";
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
  const { status: voiceStatus, languages } = useVoiceConfig();
  const [question, setQuestion] = useState("");
  const [periodDays, setPeriodDays] = useState(30);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [audioByMsgId, setAudioByMsgId] = useState<Record<number, { tts: SynthesizeResponse; text: string }>>({});
  const [speakingMsgId, setSpeakingMsgId] = useState<number | null>(null);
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
      let queryForBackend = clean;
      if (voiceLang !== "en-IN" && /[^\u0000-\u007F]/.test(clean)) {
        try {
          const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
            method: "POST",
            body: JSON.stringify({
              text: clean,
              source_language_code: voiceLang,
              target_language_code: "en-IN",
              style: "conversational",
              session_id: getVoiceSessionId(),
            }),
          });
          if (tr.translated_text) queryForBackend = tr.translated_text;
        } catch {
          // keep original query if translation fails
        }
      }
      const res = await apiFetch<CopilotResponse>("/api/copilot/chat", {
        method: "POST",
        body: JSON.stringify({
          message: queryForBackend,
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

  const speakAssistantMessage = async (msg: CopilotHistoryItem) => {
    const targetLang = languages.find((l) => l.code === voiceLang)?.tts_supported ? voiceLang : "en-IN";
    setSpeakingMsgId(msg.id);
    try {
      const cleanSummary = msg.message
        .replace(/[#*_`>|]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1400);
      let spokenText = cleanSummary;
      if (targetLang !== "en-IN") {
        const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
          method: "POST",
          body: JSON.stringify({
            text: cleanSummary,
            source_language_code: "en-IN",
            target_language_code: targetLang,
            style: "conversational",
            session_id: getVoiceSessionId(),
          }),
        });
        spokenText = tr.translated_text || cleanSummary;
      }
      const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
        method: "POST",
        body: JSON.stringify({
          text: spokenText,
          language_code: targetLang,
          speaker: "shubh",
          feature_area: "growth_copilot",
          session_id: getVoiceSessionId(),
        }),
      });
      setAudioByMsgId((prev) => ({ ...prev, [msg.id]: { tts, text: spokenText } }));
    } catch (e) {
      toast({
        title: "Could not synthesize insight",
        description: e instanceof Error ? e.message : "Error",
        variant: "error",
      });
    } finally {
      setSpeakingMsgId(null);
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
          <CardHeader className="border-b border-border space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-primary-accent" /> Growth analyst thread
              </CardTitle>
              <div className="flex items-center gap-2">
                <div className="w-48">
                  <LanguageSelector
                    id="copilot-voice-lang"
                    value={voiceLang}
                    onChange={setVoiceLang}
                    languages={languages}
                    disableUnsupportedTts
                  />
                </div>
                <Badge variant="default">Evidence-Grounded Mode</Badge>
              </div>
            </div>
            <CardDescription>
              Distinguishes observed synthetic telemetry from proposed experiments. Speak or listen in Indian languages.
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        Metric-grounded summary (synthetic data)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={speakingMsgId === m.id}
                        onClick={() => void speakAssistantMessage(m)}
                      >
                        {speakingMsgId === m.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                        <span>Listen ({voiceLang})</span>
                      </Button>
                    </div>

                    {audioByMsgId[m.id] && (
                      <VoiceAudioPlayer
                        audioBase64={audioByMsgId[m.id].tts.audio_base64}
                        mimeType={audioByMsgId[m.id].tts.audio_mime_type}
                        fallbackText={audioByMsgId[m.id].text}
                        languageCode={audioByMsgId[m.id].tts.language_code}
                        providerMode={audioByMsgId[m.id].tts.provider_mode}
                        durationSeconds={audioByMsgId[m.id].tts.duration_seconds}
                        compact
                        featureArea="growth_copilot"
                      />
                    )}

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

          <div className="p-4 pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <VoiceRecorder
                compact
                languageCode={voiceLang}
                mode="codemix"
                sarvamAvailable={voiceStatus?.provider_mode === "sarvam_live"}
                buttonLabel="Speak Question"
                onTranscribed={(res) => {
                  if (res.transcript) setQuestion(res.transcript);
                }}
              />
              <span className="text-[11px] text-muted-foreground">
                Voice input populates the prompt box for review before sending.
              </span>
            </div>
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

"use client";

import React, { useState } from "react";
import { Bot, Loader2, Mic, Send, ShieldAlert, Sparkles } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CollapsibleSection,
  PastelIcon,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/StateBanners";
import {
  VoiceConversationResponse,
  apiFetch,
  getVoiceSessionId,
} from "@/lib/api";

interface MentorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  englishText?: string;
  response?: VoiceConversationResponse;
}

const STARTER_PROMPTS = [
  {
    label: "Hindi · Article 21",
    language: "hi-IN",
    text: "UPSC Prelims ke liye Article 21 (Right to Life) ko simple shabdon mein samjhaiye.",
  },
  {
    label: "Tamil · RBI Repo Rate",
    language: "ta-IN",
    text: "RBI Repo Rate உயர்வது பணவீக்கத்தை எவ்வாறு கட்டுப்படுத்துகிறது?",
  },
  {
    label: "Hinglish · Study Habit",
    language: "hi-IN",
    text: "Mera D7 retention low lag raha hai—ek busy student ke liye 7-day UPSC revision habit kaise banau?",
  },
  {
    label: "GrowthLab · Activation",
    language: "en-IN",
    text: "Based on GrowthLab synthetic data, which voice experiment should we prioritize for activation?",
  },
];

export default function VoiceMentorPage() {
  const { status, languages, speakers, limits, refresh } = useVoiceConfig();
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [speaker, setSpeaker] = useState("priya");
  const [subjectHint, setSubjectHint] = useState("UPSC Polity & Governance");
  const [includeAudio, setIncludeAudio] = useState(true);
  const [draftInput, setDraftInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<MentorMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "नमस्ते! मैं GrowthLab AI Voice Mentor हूँ। आप हिंदी, तमिल, तेलुगु, मराठी, बंगाली या हिंग्लिश में अपना UPSC प्रश्न पूछ सकते हैं।",
      englishText:
        "Namaste! I am the GrowthLab AI Voice Mentor. Ask your UPSC preparation or GrowthLab analytics question in Hindi, regional languages, or Hinglish.",
    },
  ]);

  const sarvamLive = status?.provider_mode === "sarvam_live";

  const sendTurn = async (textOverride?: string, langOverride?: string) => {
    const query = (textOverride ?? draftInput).trim();
    const activeLang = langOverride || languageCode;
    if (!query || sending) return;

    setError(null);
    setSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: query },
    ]);
    if (!textOverride) setDraftInput("");

    try {
      const res = await apiFetch<VoiceConversationResponse>("/api/voice/conversation", {
        method: "POST",
        body: JSON.stringify({
          transcript: query,
          source_language_code: activeLang,
          target_language_code: activeLang,
          speaker,
          include_audio: includeAudio,
          subject_hint: subjectHint,
          session_id: getVoiceSessionId(),
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.response_text_localized,
          englishText: res.response_text_english,
          response: res,
        },
      ]);
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice Mentor failed to respond.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multilingual AI Voice Mentor"
        description="Speak or type UPSC doubts and growth questions in regional Indian languages with Sarvam translation, reasoning, and audio replies."
        actions={
          <Badge variant={sarvamLive ? "success" : "warning"}>
            {sarvamLive ? `Sarvam Live (${status?.chat_model})` : "Grounded Demo Fallback"}
          </Badge>
        }
      />

      {/* Explicit non-official & non-predictive disclosure */}
      <div className="flex items-start gap-2.5 rounded-xl border border-coral/30 bg-pastel-coral px-4 py-3 text-xs text-foreground">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D65D41] dark:text-[#FF9276]" />
        <div>
          <strong>Educational Study Assistant Disclosure:</strong> Grounded in GrowthLab&apos;s sample UPSC bank and synthetic dataset. Not an official SuperKalam mentor and not predictive of actual UPSC exam outcomes. Audio replies never auto-play—click Play when ready.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <PastelIcon tone="purple">
                  <Mic className="h-4 w-4" />
                </PastelIcon>
                <CardTitle>Voice &amp; Language Settings</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <LanguageSelector
                id="mentor-language"
                label="Conversation Language"
                value={languageCode}
                onChange={setLanguageCode}
                languages={languages}
                showQuickPills
              />

              <div className="space-y-1.5">
                <label htmlFor="mentor-speaker" className="text-xs font-medium text-foreground">
                  Mentor Voice (bulbul:v3)
                </label>
                <Select
                  id="mentor-speaker"
                  value={speaker}
                  onChange={(e) => setSpeaker(e.target.value)}
                >
                  {speakers.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label} — {sp.style}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="mentor-subject" className="text-xs font-medium text-foreground">
                  Focus Domain
                </label>
                <Select
                  id="mentor-subject"
                  value={subjectHint}
                  onChange={(e) => setSubjectHint(e.target.value)}
                >
                  <option value="UPSC Polity & Governance">UPSC Polity &amp; Governance</option>
                  <option value="Indian Economy & RBI">Indian Economy &amp; RBI</option>
                  <option value="Environment & Biodiversity">Environment &amp; Biodiversity</option>
                  <option value="Modern History & Culture">Modern History &amp; Culture</option>
                  <option value="GrowthLab Retention & Experiments">GrowthLab Retention &amp; Experiments</option>
                </Select>
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  className="accent-[#39358B]"
                />
                <span>Synthesize spoken audio reply (manual playback)</span>
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Try Multilingual Starters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setLanguageCode(item.language);
                    setDraftInput(item.text);
                  }}
                  className="w-full rounded-xl border border-border bg-elevated px-3 py-2 text-left text-xs transition-colors hover:bg-surface hover:border-primary/40"
                >
                  <div className="font-semibold text-foreground">{item.label}</div>
                  <div className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{item.text}</div>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Conversation Column */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="flex flex-col">
            <CardContent className="space-y-4 pt-5 max-h-[540px] overflow-y-auto">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] rounded-2xl bg-[#39358B] px-4 py-3 text-sm text-white shadow-soft"
                      : "mr-auto max-w-[92%] rounded-2xl border border-border bg-elevated p-4 space-y-3"
                  }
                >
                  {msg.role === "assistant" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <Bot className="h-3.5 w-3.5 text-primary-accent" />
                        GrowthLab Voice Mentor
                      </span>
                      {msg.response && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={msg.response.reasoning_mode === "sarvam_live" ? "success" : "secondary"}>
                            {msg.response.reasoning_mode}
                          </Badge>
                          <Badge variant="outline" className="tabular-nums">
                            {msg.response.latency_ms}ms
                          </Badge>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                  {msg.role === "assistant" && msg.response && (
                    <>
                      <VoiceAudioPlayer
                        audioBase64={msg.response.audio_base64}
                        mimeType={msg.response.audio_mime_type}
                        fallbackText={msg.text}
                        languageCode={msg.response.target_language_code}
                        providerMode={msg.response.tts_mode}
                        durationSeconds={msg.response.audio_duration_seconds}
                        label="Mentor Reply Audio"
                        featureArea="voice_mentor"
                      />

                      {msg.englishText && msg.englishText !== msg.text && (
                        <CollapsibleSection title="View English Reference & Grounding Sources">
                          <p className="text-xs leading-relaxed text-foreground">{msg.englishText}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {msg.response.sources.map((src) => (
                              <Badge key={src} variant="outline">{src}</Badge>
                            ))}
                          </div>
                        </CollapsibleSection>
                      )}
                    </>
                  )}
                </div>
              ))}
            </CardContent>

            <div className="border-t border-border p-4 space-y-3 bg-surface rounded-b-2xl">
              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <VoiceRecorder
                  compact
                  languageCode={languageCode}
                  mode="codemix"
                  maxSeconds={limits?.max_recording_seconds || 25}
                  sarvamAvailable={sarvamLive}
                  buttonLabel="Dictate Question (Mic)"
                  onTranscribed={(res) => {
                    if (res.transcript) {
                      setDraftInput(res.transcript);
                    } else if (res.warning) {
                      setError(res.warning);
                    }
                  }}
                  onError={(msg) => setError(msg)}
                />
                <span className="text-[11px] text-muted-foreground">
                  Review your dictated transcript below before sending.
                </span>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Textarea
                  rows={2}
                  value={draftInput}
                  onChange={(e) => setDraftInput(e.target.value)}
                  placeholder="Type or dictate your UPSC question in Hindi, Hinglish, regional language, or English..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendTurn();
                    }
                  }}
                />
                <Button
                  type="button"
                  disabled={sending || !draftInput.trim()}
                  onClick={() => void sendTurn()}
                  className="sm:self-end"
                >
                  {sending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Thinking...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Ask Mentor
                    </>
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary-accent" />
                <span>Pipeline: STT (saaras:v4) → Review → Reasoning (sarvam-105b) → Localization → TTS (bulbul:v3).</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

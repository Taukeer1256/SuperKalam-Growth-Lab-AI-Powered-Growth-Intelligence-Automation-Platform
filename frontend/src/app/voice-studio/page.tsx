"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, FileAudio, Loader2, Mic, ShieldCheck, Volume2 } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CollapsibleSection,
  PastelIcon,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ErrorState, PageHeader } from "@/components/ui/StateBanners";
import {
  SynthesizeResponse,
  TranscribeResponse,
  apiFetch,
  apiUploadForm,
  getVoiceSessionId,
} from "@/lib/api";

const TTS_PRESETS = [
  {
    label: "Hindi Polity",
    language: "hi-IN",
    text: "नमस्ते विद्यार्थियों! आज हम भारतीय संविधान के अनुच्छेद 21, यानी प्राण और दैहिक स्वतंत्रता के अधिकार का संक्षिप्त पुनरीक्षण करेंगे।",
  },
  {
    label: "Tamil Economy",
    language: "ta-IN",
    text: "வணக்கம்! இந்திய ரிசர்வ் வங்கியின் ரெப்போ வட்டி விகிதம் பணவீக்கத்தை எவ்வாறு கட்டுப்படுத்துகிறது என்பதை இன்று சுருக்கமாகப் பார்ப்போம்.",
  },
  {
    label: "Hinglish Revision",
    language: "hi-IN",
    text: "Chaliye UPSC Prelims ke liye Fundamental Rights Articles 14 se 18 tak ke key points 60 seconds mein revise karte hain.",
  },
];

export default function VoiceStudioPage() {
  const { status, languages, speakers, limits, loading, error, refresh } = useVoiceConfig();

  // STT state
  const [sttLang, setSttLang] = useState("hi-IN");
  const [sttMode, setSttMode] = useState<"transcribe" | "codemix" | "translate" | "translit" | "verbatim">("transcribe");
  const [transcript, setTranscript] = useState("");
  const [sttResult, setSttResult] = useState<TranscribeResponse | null>(null);
  const [sttError, setSttError] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // TTS state
  const [ttsLang, setTtsLang] = useState("hi-IN");
  const [speaker, setSpeaker] = useState("shubh");
  const [pace, setPace] = useState(1.0);
  const [ttsText, setTtsText] = useState(TTS_PRESETS[0].text);
  const [ttsResult, setTtsResult] = useState<SynthesizeResponse | null>(null);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setSttError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language_code", sttLang);
      form.append("mode", sttMode);
      form.append("session_id", getVoiceSessionId());
      const res = await apiUploadForm<TranscribeResponse>("/api/voice/transcribe", form);
      setSttResult(res);
      if (res.transcript) {
        setTranscript(res.transcript);
      } else if (res.warning) {
        setSttError(res.warning);
      }
      void refresh();
    } catch (err) {
      setSttError(err instanceof Error ? err.message : "Audio transcription failed.");
    } finally {
      setUploadingFile(false);
      e.target.value = "";
    }
  };

  const handleSynthesize = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!ttsText.trim()) return;
    setTtsLoading(true);
    setTtsError(null);
    try {
      const res = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
        method: "POST",
        body: JSON.stringify({
          text: ttsText,
          language_code: ttsLang,
          speaker,
          pace,
          feature_area: "voice_studio",
          session_id: getVoiceSessionId(),
        }),
      });
      setTtsResult(res);
      void refresh();
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : "Speech synthesis failed.");
    } finally {
      setTtsLoading(false);
    }
  };

  if (error && !status) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Sarvam Voice AI Studio"
          description="Live Indian-language Speech-to-Text (saaras:v4) and Text-to-Speech (bulbul:v3) sandbox."
        />
        <ErrorState message={error} onRetry={refresh} />
      </div>
    );
  }

  const sarvamLive = status?.provider_mode === "sarvam_live";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sarvam Voice AI Studio"
        description="Test live Indian-language Speech-to-Text (saaras:v4) and neural Text-to-Speech (bulbul:v3) for tier-2/3 EdTech accessibility."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={sarvamLive ? "success" : "warning"}>
              {loading
                ? "Checking Sarvam..."
                : sarvamLive
                ? `Sarvam Live (${status?.stt_model} · ${status?.tts_model})`
                : "Sarvam Offline / Browser Fallback"}
            </Badge>
            {status && (
              <Badge variant="outline" className="tabular-nums">
                Quota: {status.daily_requests_used}/{status.max_daily_requests} today
              </Badge>
            )}
          </div>
        }
      />

      {status && (
        <CollapsibleSection
          title="Live API Status & In-Memory Privacy Safeguard"
          subtitle={sarvamLive ? "Server-side authenticated · Zero exposed keys" : "Configure SARVAM_API_KEY on backend"}
        >
          <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            <div className="space-y-1">
              <p className="text-foreground font-medium">{status.status_message}</p>
              <p>{status.privacy_notice}</p>
            </div>
          </div>
        </CollapsibleSection>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Speech-to-Text */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PastelIcon tone="purple">
                  <Mic className="h-4 w-4" />
                </PastelIcon>
                <div>
                  <CardTitle>Speech-to-Text (saaras:v4)</CardTitle>
                  <CardDescription>
                    Record up to {limits?.max_recording_seconds || 25}s or upload WAV/WebM/MP3 audio.
                  </CardDescription>
                </div>
              </div>
              <Badge variant="default">STT</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <LanguageSelector
                id="stt-language"
                label="Spoken Language"
                value={sttLang}
                onChange={setSttLang}
                languages={languages}
                allowAutoDetect
              />
              <div className="space-y-1.5">
                <label htmlFor="stt-mode" className="text-xs font-medium text-foreground">
                  Recognition Mode
                </label>
                <Select
                  id="stt-mode"
                  value={sttMode}
                  onChange={(e) => setSttMode(e.target.value as typeof sttMode)}
                >
                  <option value="transcribe">Transcribe (Native Script)</option>
                  <option value="codemix">Code-Mix (Hinglish / Bilingual)</option>
                  <option value="translate">Speech → English Translation</option>
                  <option value="translit">Transliterate (Roman Script)</option>
                  <option value="verbatim">Verbatim (Exact Spoken)</option>
                </Select>
              </div>
            </div>

            <VoiceRecorder
              languageCode={sttLang}
              mode={sttMode}
              maxSeconds={limits?.max_recording_seconds || 25}
              sarvamAvailable={sarvamLive}
              buttonLabel="Click to speak Hindi, regional language, or Hinglish"
              onTranscribed={(res) => {
                setSttResult(res);
                setSttError(res.warning);
                if (res.transcript) setTranscript(res.transcript);
                void refresh();
              }}
              onError={(msg) => setSttError(msg)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-elevated px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <FileAudio className="h-4 w-4 text-primary-accent" />
                <span>Or upload audio clip (.wav, .webm, .mp3, .m4a):</span>
              </div>
              <label className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 font-medium text-foreground hover:bg-elevated">
                {uploadingFile ? "Uploading..." : "Choose File"}
                <input
                  type="file"
                  accept="audio/*,.wav,.webm,.mp3,.ogg,.m4a"
                  onChange={handleAudioUpload}
                  disabled={uploadingFile}
                  className="sr-only"
                />
              </label>
            </div>

            {sttError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {sttError}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="stt-output" className="font-medium text-foreground">
                  Transcript Output (Editable)
                </label>
                {sttResult && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {sttResult.language_code} · {sttResult.latency_ms}ms · {sttResult.model_used}
                  </span>
                )}
              </div>
              <Textarea
                id="stt-output"
                rows={4}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Your transcribed speech will appear here—or type sample text directly to test Text-to-Speech."
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!transcript.trim()}
                onClick={() => {
                  setTtsText(transcript);
                  if (sttLang !== "unknown") {
                    const meta = languages.find((l) => l.code === sttLang);
                    if (meta?.tts_supported) setTtsLang(sttLang);
                  }
                }}
              >
                <ArrowRight className="h-3.5 w-3.5" /> Copy to TTS Synthesizer
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right: Text-to-Speech */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PastelIcon tone="coral">
                  <Volume2 className="h-4 w-4" />
                </PastelIcon>
                <div>
                  <CardTitle>Neural Text-to-Speech (bulbul:v3)</CardTitle>
                  <CardDescription>
                    Synthesizes regional study notes with automatic multi-chunk WAV stitching.
                  </CardDescription>
                </div>
              </div>
              <Badge variant="coral">TTS</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {TTS_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setTtsLang(preset.language);
                    setTtsText(preset.text);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            <form onSubmit={handleSynthesize} className="space-y-4">
              <LanguageSelector
                id="tts-language"
                label="Output Voice Language (11 TTS-enabled languages)"
                value={ttsLang}
                onChange={setTtsLang}
                languages={languages}
                disableUnsupportedTts
                showQuickPills
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="tts-speaker" className="text-xs font-medium text-foreground">
                    Speaker Persona (bulbul:v3)
                  </label>
                  <Select
                    id="tts-speaker"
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
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="tts-pace" className="font-medium text-foreground">
                      Speech Pace
                    </label>
                    <span className="tabular-nums text-muted-foreground">{pace.toFixed(2)}x</span>
                  </div>
                  <input
                    id="tts-pace"
                    type="range"
                    min={0.75}
                    max={1.5}
                    step={0.05}
                    value={pace}
                    onChange={(e) => setPace(Number(e.target.value))}
                    className="w-full accent-[#39358B]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="tts-input" className="font-medium text-foreground">
                    Script Text
                  </label>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {ttsText.length} / 6000 chars
                  </span>
                </div>
                <Textarea
                  id="tts-input"
                  rows={4}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder="Paste UPSC study explanation, reminder, or regional greeting..."
                />
              </div>

              {ttsError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {ttsError}
                </div>
              )}

              <Button type="submit" disabled={ttsLoading || !ttsText.trim()} className="w-full">
                {ttsLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Synthesizing Speech...
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" /> Generate Audio
                  </>
                )}
              </Button>
            </form>

            {ttsResult && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <Badge variant={ttsResult.provider_mode === "sarvam_live" ? "success" : "warning"}>
                    {ttsResult.provider_mode === "sarvam_live"
                      ? `Live Sarvam WAV · ${ttsResult.chunks_synthesized} chunk(s)`
                      : "Browser Speech Fallback"}
                  </Badge>
                  <span className="tabular-nums">
                    {ttsResult.latency_ms}ms {ttsResult.cached ? "· cached" : ""}
                  </span>
                </div>
                <VoiceAudioPlayer
                  audioBase64={ttsResult.audio_base64}
                  mimeType={ttsResult.audio_mime_type}
                  fallbackText={ttsText}
                  languageCode={ttsLang}
                  providerMode={ttsResult.provider_mode}
                  durationSeconds={ttsResult.duration_seconds}
                  label={`${ttsResult.language_code} (${ttsResult.speaker})`}
                  featureArea="voice_studio"
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Capability Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Supported Indian Language Capability Matrix</CardTitle>
          <CardDescription>
            Capabilities mirror official Sarvam model support: 11 full-stack languages + 3 STT/Translation languages without Bulbul TTS.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Language</th>
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Region Focus</th>
                  <th className="py-2 pr-3 font-medium">STT (saaras:v4)</th>
                  <th className="py-2 pr-3 font-medium">TTS (bulbul:v3)</th>
                  <th className="py-2 font-medium">Code-Mixed (mayura:v1)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {languages.map((lang) => (
                  <tr key={lang.code} className="hover:bg-elevated/60">
                    <td className="py-2 pr-3 font-medium text-foreground">
                      {lang.name} <span className="text-muted-foreground">({lang.native_name})</span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-muted-foreground">{lang.code}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{lang.region}</td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-1 text-[#28B88A]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      {lang.tts_supported ? (
                        <Badge variant="success">Supported</Badge>
                      ) : (
                        <Badge variant="secondary" title={lang.tts_note}>Text-Only (No TTS)</Badge>
                      )}
                    </td>
                    <td className="py-2">
                      {lang.code_mixed_supported ? (
                        <Badge variant="default">Yes</Badge>
                      ) : (
                        <Badge variant="outline">Formal Only</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { ArrowLeftRight, Languages, Loader2, Sparkles, Volume2 } from "lucide-react";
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
  PastelIcon,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/StateBanners";
import {
  SynthesizeResponse,
  TranslateResponse,
  apiFetch,
  getVoiceSessionId,
} from "@/lib/api";

const SAMPLE_SENTENCES = [
  {
    label: "UPSC Prelims Onboarding CTA",
    source: "en-IN",
    text: "Start your free 5-minute UPSC Readiness Assessment today and unlock a personalized 7-day study plan.",
  },
  {
    label: "Hindi Student Query → English",
    source: "hi-IN",
    text: "सर मुझे मॉडर्न हिस्ट्री के 1919 से 1942 के आंदोलन एक आसान टाइमलाइन में समझने हैं।",
  },
  {
    label: "Code-Mixed Marketing Hook",
    source: "en-IN",
    text: "Confused about UPSC Prelims Polity? Practice 10 high-yield MCQs daily in your own language.",
  },
];

export default function VoiceTranslatorPage() {
  const { status, languages, limits, refresh } = useVoiceConfig();
  const [sourceLang, setSourceLang] = useState("en-IN");
  const [targetLang, setTargetLang] = useState("hi-IN");
  const [style, setStyle] = useState<"formal" | "conversational" | "code-mixed">("formal");
  const [outputScript, setOutputScript] = useState<string>("");
  const [sourceText, setSourceText] = useState(SAMPLE_SENTENCES[0].text);
  const [result, setResult] = useState<TranslateResponse | null>(null);
  const [ttsAudio, setTtsAudio] = useState<SynthesizeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sarvamLive = status?.provider_mode === "sarvam_live";
  const targetMeta = languages.find((l) => l.code === targetLang);

  const swapLanguages = () => {
    if (sourceLang === "unknown" || sourceLang === "auto") return;
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    if (result?.translated_text) {
      setSourceText(result.translated_text);
      setResult(null);
      setTtsAudio(null);
    }
  };

  const handleTranslate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!sourceText.trim()) return;
    setLoading(true);
    setError(null);
    setTtsAudio(null);
    try {
      const res = await apiFetch<TranslateResponse>("/api/voice/translate", {
        method: "POST",
        body: JSON.stringify({
          text: sourceText,
          source_language_code: sourceLang,
          target_language_code: targetLang,
          style,
          output_script: style === "code-mixed" || style === "conversational" ? outputScript || null : null,
          session_id: getVoiceSessionId(),
        }),
      });
      setResult(res);
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSpeakTranslation = async () => {
    if (!result?.translated_text || !targetMeta?.tts_supported) return;
    setTtsLoading(true);
    try {
      const audio = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
        method: "POST",
        body: JSON.stringify({
          text: result.translated_text,
          language_code: targetLang,
          speaker: "shubh",
          feature_area: "voice_translator",
          session_id: getVoiceSessionId(),
        }),
      });
      setTtsAudio(audio);
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not synthesize translated text.");
    } finally {
      setTtsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multilingual Voice Translator"
        description="Switch effortlessly between formal study translation (sarvam-translate:v1) and conversational Hinglish/regional phrasing (mayura:v1), with one-click voiceover."
        actions={
          <Badge variant={sarvamLive ? "success" : "warning"}>
            {sarvamLive ? "Sarvam Live (Translate + Mayura)" : "Offline Preview"}
          </Badge>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <PastelIcon tone="cyan">
                <Languages className="h-4 w-4" />
              </PastelIcon>
              <div>
                <CardTitle>Speech &amp; Text Localization Workbench</CardTitle>
                <CardDescription>
                  Supports Speech → Translated Text &amp; Audio, Formal NCERT Notes, and Conversational Code-Mixed Copy.
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_SENTENCES.map((s) => (
                <Button
                  key={s.label}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSourceLang(s.source);
                    setSourceText(s.text);
                  }}
                >
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleTranslate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-11 md:items-end">
              <div className="md:col-span-5">
                <LanguageSelector
                  id="tr-source"
                  label="Source Language"
                  value={sourceLang}
                  onChange={setSourceLang}
                  languages={languages}
                  allowAutoDetect
                />
              </div>

              <div className="flex justify-center md:col-span-1">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={swapLanguages}
                  aria-label="Swap source and target languages"
                  title="Swap languages"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </Button>
              </div>

              <div className="md:col-span-5">
                <LanguageSelector
                  id="tr-target"
                  label="Target Language"
                  value={targetLang}
                  onChange={setTargetLang}
                  languages={languages}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="tr-style" className="text-xs font-medium text-foreground">
                  Translation Register / Model
                </label>
                <Select
                  id="tr-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as typeof style)}
                >
                  <option value="formal">Formal Study Copy (sarvam-translate:v1 · 22 languages)</option>
                  <option value="conversational">Conversational / Modern (mayura:v1)</option>
                  <option value="code-mixed">Code-Mixed Hinglish / Bilingual (mayura:v1)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tr-script" className="text-xs font-medium text-foreground">
                  Script Style (for Mayura Conversational)
                </label>
                <Select
                  id="tr-script"
                  value={outputScript}
                  disabled={style === "formal"}
                  onChange={(e) => setOutputScript(e.target.value)}
                >
                  <option value="">Default Script</option>
                  <option value="fully-native">Fully Native Script</option>
                  <option value="spoken-form">Spoken Conversational Form</option>
                  <option value="roman">Romanized / Hinglish Script</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="tr-input" className="text-xs font-medium text-foreground">
                    Input Text or Dictate via Microphone
                  </label>
                  <VoiceRecorder
                    compact
                    languageCode={sourceLang}
                    mode={style === "code-mixed" ? "codemix" : "transcribe"}
                    maxSeconds={limits?.max_recording_seconds || 25}
                    sarvamAvailable={sarvamLive}
                    buttonLabel="Speak Input"
                    onTranscribed={(r) => {
                      if (r.transcript) setSourceText(r.transcript);
                    }}
                    onError={(msg) => setError(msg)}
                  />
                </div>
                <Textarea
                  id="tr-input"
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Speak or type text to localize..."
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">Localized Output</span>
                  {result && (
                    <Badge variant={result.provider_mode === "sarvam_live" ? "success" : "warning"}>
                      {result.model_used} · {result.latency_ms}ms
                    </Badge>
                  )}
                </div>
                <div className="min-h-[126px] rounded-xl border border-border bg-elevated p-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                  {result ? (
                    result.translated_text
                  ) : (
                    <span className="text-muted-foreground">
                      Translated copy will appear here after running Sarvam translation.
                    </span>
                  )}
                </div>

                {result?.fallback_notice && (
                  <p className="text-[11px] text-muted-foreground">{result.fallback_notice}</p>
                )}

                {result && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {targetMeta?.tts_supported ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={ttsLoading}
                        onClick={handleSpeakTranslation}
                      >
                        {ttsLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span>Generate Spoken Audio</span>
                      </Button>
                    ) : (
                      <Badge variant="secondary">
                        Bulbul TTS unavailable for {targetMeta?.name}; text output ready
                      </Badge>
                    )}
                  </div>
                )}

                {ttsAudio && (
                  <VoiceAudioPlayer
                    audioBase64={ttsAudio.audio_base64}
                    mimeType={ttsAudio.audio_mime_type}
                    fallbackText={result?.translated_text}
                    languageCode={targetLang}
                    providerMode={ttsAudio.provider_mode}
                    durationSeconds={ttsAudio.duration_seconds}
                    label="Translated Audio"
                    featureArea="voice_translator"
                  />
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading || !sourceText.trim()}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Translating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Translate with Sarvam AI
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

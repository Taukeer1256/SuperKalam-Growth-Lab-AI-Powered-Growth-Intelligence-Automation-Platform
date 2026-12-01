"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, MessageSquare, ShieldCheck, Trash2 } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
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
  Textarea,
} from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/StateBanners";
import { VoiceFeedbackItem, apiFetch, getVoiceSessionId } from "@/lib/api";

const SAMPLE_FEEDBACK = [
  {
    label: "Hindi Comprehension Sample",
    lang: "hi-IN",
    text: "मेरा माध्यम हिंदी है, इसलिए Polity के कठिन अनुच्छेद छोटे हिंदी ऑडियो में मिलें तो बहुत आसानी होगी।",
  },
  {
    label: "Hinglish Onboarding Friction",
    lang: "hi-IN",
    text: "Signup ke turant baad agar 3-minute ka voice test dikhe to better rahega, abhi form thoda lamba lagta hai.",
  },
];

export default function VoiceFeedbackPage() {
  const { status, languages, limits } = useVoiceConfig();
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [transcript, setTranscript] = useState("");
  const [initialTranscript, setInitialTranscript] = useState("");
  const [translateToEnglish, setTranslateToEnglish] = useState(true);
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<VoiceFeedbackItem[]>([]);

  const loadFeedback = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await apiFetch<VoiceFeedbackItem[]>("/api/voice/feedback");
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load feedback submissions.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim() || !consentGiven) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiFetch<VoiceFeedbackItem>("/api/voice/feedback", {
        method: "POST",
        body: JSON.stringify({
          transcript,
          language_code: languageCode,
          translate_to_english: translateToEnglish,
          edited_by_user: initialTranscript !== "" && transcript.trim() !== initialTranscript.trim(),
          consent_given: consentGiven,
          user_pseudo_id: getVoiceSessionId(),
          session_id: getVoiceSessionId(),
        }),
      });
      setItems((prev) => [created, ...prev]);
      setTranscript("");
      setInitialTranscript("");
      setConsentGiven(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/voice/feedback/${id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete entry.");
    }
  };

  const sarvamLive = status?.provider_mode === "sarvam_live";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opt-In Multilingual Voice Feedback"
        description="Collect regional student friction notes cleanly—audio is transcribed transiently in memory and only saved after transcript review and explicit consent."
        actions={
          <Badge variant="outline" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Zero Raw Audio Stored
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Intake Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <PastelIcon tone="mint">
                <MessageSquare className="h-4 w-4" />
              </PastelIcon>
              <div>
                <CardTitle>Record &amp; Review Feedback</CardTitle>
                <CardDescription>
                  Speak in your native language or fill a sample note below before submitting.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_FEEDBACK.map((sample) => (
                <Button
                  key={sample.label}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLanguageCode(sample.lang);
                    setTranscript(sample.text);
                    setInitialTranscript(sample.text);
                  }}
                >
                  {sample.label}
                </Button>
              ))}
            </div>

            <LanguageSelector
              id="fb-language"
              label="Feedback Language"
              value={languageCode}
              onChange={setLanguageCode}
              languages={languages}
            />

            <VoiceRecorder
              languageCode={languageCode}
              mode="codemix"
              maxSeconds={limits?.max_recording_seconds || 25}
              sarvamAvailable={sarvamLive}
              buttonLabel="Record Student Feedback (up to 25s)"
              onTranscribed={(res) => {
                if (res.transcript) {
                  setTranscript(res.transcript);
                  setInitialTranscript(res.transcript);
                  if (res.language_code && res.language_code !== "unknown") {
                    setLanguageCode(res.language_code);
                  }
                }
              }}
              onError={(msg) => setError(msg)}
            />

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="fb-transcript" className="text-xs font-medium text-foreground">
                  Reviewed Transcript (Edit before submitting)
                </label>
                <Textarea
                  id="fb-transcript"
                  rows={4}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Transcribed speech or typed student feedback..."
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={translateToEnglish}
                  onChange={(e) => setTranslateToEnglish(e.target.checked)}
                  className="accent-[#39358B]"
                />
                <span>Translate to English automatically via Sarvam for team analysis</span>
              </label>

              <label className="flex items-start gap-2 rounded-xl border border-border bg-elevated p-3 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 accent-[#39358B]"
                />
                <span>
                  <strong>Required Consent:</strong> I have reviewed my transcript and consent to storing this anonymized text note (no audio file is retained; deletable anytime).
                </span>
              </label>

              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting || !transcript.trim() || !consentGiven}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving Feedback...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Submit Consent-Verified Feedback
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Submitted Entries */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Opt-In Feedback Log ({items.length})
            </h3>
            <span className="text-[11px] text-muted-foreground">
              Themes are labeled as AI estimates
            </span>
          </div>

          {loadingList ? (
            <Card>
              <CardContent className="py-10 text-center text-xs text-muted-foreground">
                Loading feedback entries...
              </CardContent>
            </Card>
          ) : items.length === 0 ? (
            <EmptyState
              title="No opt-in voice feedback saved yet"
              description="Record or test a sample Hindi/Hinglish student note on the left, review the transcript, check consent, and save it here."
            />
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <Card key={item.id}>
                  <CardContent className="pt-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="default">{item.language_code}</Badge>
                        <Badge variant="coral">
                          AI Theme Estimate: {item.category}
                        </Badge>
                        {item.edited_by_user && (
                          <Badge variant="outline">User Reviewed</Badge>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`Delete feedback ${item.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>

                    <p className="text-sm text-foreground leading-relaxed">
                      {item.original_transcript}
                    </p>

                    {item.english_translation &&
                      item.english_translation !== item.original_transcript && (
                        <div className="rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-muted-foreground">
                          <strong className="text-foreground">English Translation: </strong>
                          {item.english_translation}
                        </div>
                      )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>{item.ai_mode} · {item.latency_ms}ms</span>
                      <span>{new Date(item.created_at).toLocaleString()}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

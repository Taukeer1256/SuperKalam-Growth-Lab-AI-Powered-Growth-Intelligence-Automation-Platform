"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, Sparkles, Trash2, Volume2 } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PastelIcon,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/StateBanners";
import {
  RegionalCampaignItem,
  SynthesizeResponse,
  apiFetch,
  getVoiceSessionId,
} from "@/lib/api";

export default function RegionalCampaignsPage() {
  const { status, languages } = useVoiceConfig();
  const [topic, setTopic] = useState("Free 5-Minute UPSC Prelims Polity Diagnostic");
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [region, setRegion] = useState("Hindi Belt (UP, Bihar, MP, Rajasthan)");
  const [channel, setChannel] = useState("Landing Page");
  const [assetType, setAssetType] = useState("Localized Hero & CTA + 20s Voiceover");
  const [targetAudience, setTargetAudience] = useState("Tier-2 & Tier-3 Hindi-medium Prelims aspirants");
  const [primaryKpi, setPrimaryKpi] = useState("Visitor-to-Assessment Start Rate (%)");
  const [hypothesis, setHypothesis] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<RegionalCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [audioById, setAudioById] = useState<Record<number, SynthesizeResponse>>({});
  const [synthId, setSynthId] = useState<number | null>(null);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<RegionalCampaignItem[]>("/api/voice/campaigns");
      setCampaigns(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const created = await apiFetch<RegionalCampaignItem>("/api/voice/campaigns", {
        method: "POST",
        body: JSON.stringify({
          topic,
          language_code: languageCode,
          region,
          channel,
          asset_type: assetType,
          target_audience: targetAudience,
          primary_kpi: primaryKpi,
          hypothesis: hypothesis.trim() || null,
          include_voiceover: true,
        }),
      });
      setCampaigns((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Campaign generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSynthesizeVoiceover = async (camp: RegionalCampaignItem) => {
    const text = camp.voiceover_script || `${camp.headline}. ${camp.body_copy}`;
    setSynthId(camp.id);
    setError(null);
    try {
      const res = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
        method: "POST",
        body: JSON.stringify({
          text,
          language_code: camp.language_code,
          speaker: "shreya",
          feature_area: "regional_campaigns",
          session_id: getVoiceSessionId(),
        }),
      });
      setAudioById((prev) => ({ ...prev, [camp.id]: res }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voiceover synthesis failed.");
    } finally {
      setSynthId(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/voice/campaigns/${id}`, { method: "DELETE" });
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete draft.");
    }
  };

  const sarvamLive = status?.provider_mode === "sarvam_live";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Regional Growth Campaigns (Proposed)"
        description="Draft vernacular landing pages, opt-in study reminders, and voiceover scripts across India—all saved strictly as Proposed campaign hypotheses, never auto-sent."
        actions={
          <Badge variant={sarvamLive ? "success" : "warning"}>
            {sarvamLive ? "Sarvam Localization Ready" : "Template Fallback Mode"}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <PastelIcon tone="yellow">
                <Megaphone className="h-4 w-4" />
              </PastelIcon>
              <div>
                <CardTitle>Generate Regional Campaign Brief</CardTitle>
                <CardDescription>
                  Translates headline, CTA, and spoken voiceover script via Sarvam AI with attached experiment hypothesis.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="camp-topic" className="text-xs font-medium text-foreground">
                  Campaign Focus
                </label>
                <Input
                  id="camp-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>

              <LanguageSelector
                id="camp-language"
                label="Target Language"
                value={languageCode}
                onChange={setLanguageCode}
                languages={languages}
                showQuickPills
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="camp-region" className="text-xs font-medium text-foreground">
                    Target Region
                  </label>
                  <Input
                    id="camp-region"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="camp-channel" className="text-xs font-medium text-foreground">
                    Distribution Channel
                  </label>
                  <Select
                    id="camp-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                  >
                    <option value="Landing Page">Landing Page</option>
                    <option value="YouTube Shorts / Reels">YouTube Shorts / Reels</option>
                    <option value="WhatsApp Opt-in Study Digest">WhatsApp Opt-in Digest</option>
                    <option value="SEO Regional Guide">SEO Regional Guide</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="camp-kpi" className="text-xs font-medium text-foreground">
                  Primary Success Metric
                </label>
                <Input
                  id="camp-kpi"
                  value={primaryKpi}
                  onChange={(e) => setPrimaryKpi(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="camp-hyp" className="text-xs font-medium text-foreground">
                  Optional Custom Hypothesis
                </label>
                <Textarea
                  id="camp-hyp"
                  rows={2}
                  value={hypothesis}
                  onChange={(e) => setHypothesis(e.target.value)}
                  placeholder="Leave blank to auto-generate a measurable regional hypothesis..."
                />
              </div>

              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              <Button type="submit" disabled={generating || !topic.trim()} className="w-full">
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating Draft...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Create Proposed Campaign Draft
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          {loading ? (
            <Card>
              <CardContent className="py-10 text-center text-xs text-muted-foreground">
                Loading campaign drafts...
              </CardContent>
            </Card>
          ) : campaigns.length === 0 ? (
            <EmptyState
              title="No regional campaigns drafted yet"
              description="Create a localized UPSC acquisition or onboarding draft on the left—all items remain in Proposed status for human approval."
            />
          ) : (
            campaigns.map((camp) => {
              const langMeta = languages.find((l) => l.code === camp.language_code);
              const audio = audioById[camp.id];
              return (
                <Card key={camp.id}>
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="warning">{camp.status}</Badge>
                        <Badge variant="default">{camp.language_code}</Badge>
                        <Badge variant="outline">{camp.channel}</Badge>
                        <Badge variant={camp.generation_mode === "sarvam_live" ? "success" : "secondary"}>
                          {camp.generation_mode}
                        </Badge>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDelete(camp.id)}
                        aria-label={`Delete campaign ${camp.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>

                    <div>
                      <div className="text-base font-semibold text-foreground">{camp.headline}</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{camp.body_copy}</p>
                      <div className="mt-2 inline-flex rounded-lg bg-pastel-purple px-2.5 py-1 text-xs font-medium text-primary-accent">
                        CTA: {camp.cta}
                      </div>
                    </div>

                    {camp.voiceover_script && (
                      <div className="rounded-xl border border-border bg-elevated p-3 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">Voiceover Script</span>
                          {langMeta?.tts_supported ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={synthId === camp.id}
                              onClick={() => void handleSynthesizeVoiceover(camp)}
                            >
                              {synthId === camp.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                              <span>Listen to Voiceover</span>
                            </Button>
                          ) : (
                            <Badge variant="secondary">Text-only ({langMeta?.name})</Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground leading-relaxed">{camp.voiceover_script}</p>
                        {audio && (
                          <VoiceAudioPlayer
                            audioBase64={audio.audio_base64}
                            mimeType={audio.audio_mime_type}
                            fallbackText={camp.voiceover_script}
                            languageCode={camp.language_code}
                            providerMode={audio.provider_mode}
                            durationSeconds={audio.duration_seconds}
                            compact
                            featureArea="regional_campaigns"
                          />
                        )}
                      </div>
                    )}

                    <div className="rounded-xl border border-border/80 bg-surface px-3 py-2 text-[11px] text-muted-foreground">
                      <strong className="text-foreground">Hypothesis ({camp.primary_kpi} · {camp.measurement_window}): </strong>
                      {camp.hypothesis}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileDown,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Volume2,
  XCircle,
} from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { useAppContext } from "@/components/providers";
import { ContentDraft, SynthesizeResponse, TranslateResponse, apiFetch, getVoiceSessionId, useApiBaseUrl } from "@/lib/api";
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
  Input,
  PastelIcon,
  PastelTone,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { EmptyState, GenerationModeBadge, PageHeader } from "@/components/ui/StateBanners";

const CONTENT_FORMATS = [
  "SEO blog draft",
  "Instagram carousel",
  "YouTube video script",
  "Short video script",
  "LinkedIn post",
  "Email newsletter",
  "Study notes",
  "Multiple-choice quiz",
  "Landing page copy",
  "Opt-in notification draft",
  "Daily current affairs audio",
  "UPSC audio explainer",
];

const FORMAT_TONES: Record<string, PastelTone> = {
  "SEO blog draft": "mint",
  "Instagram carousel": "coral",
  "YouTube video script": "purple",
  "Short video script": "yellow",
  "LinkedIn post": "cyan",
  "Email newsletter": "mint",
  "Study notes": "indigo",
  "Multiple-choice quiz": "coral",
  "Landing page copy": "purple",
  "Opt-in notification draft": "yellow",
  "Daily current affairs audio": "coral",
  "UPSC audio explainer": "purple",
};

export default function ContentStudioPage() {
  const apiBaseUrl = useApiBaseUrl();
  const { toast } = useAppContext();
  const { languages, speakers } = useVoiceConfig();
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [voiceSpeaker, setVoiceSpeaker] = useState("shubh");
  const [translatedVoiceScript, setTranslatedVoiceScript] = useState("");
  const [voiceAudio, setVoiceAudio] = useState<SynthesizeResponse | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);

  const [topic, setTopic] = useState("Article 123 Presidential Ordinance Power");
  const [targetAudience, setTargetAudience] = useState("UPSC CSE Prelims & Mains Aspirants");
  const [contentFormat, setContentFormat] = useState(CONTENT_FORMATS[0]);
  const [language, setLanguage] = useState("English");
  const [tone, setTone] = useState("Clear, Mentor-like & Analytical");
  const [contentLength, setContentLength] = useState("Medium");
  const [targetKeyword, setTargetKeyword] = useState("Article 123 UPSC Polity");
  const [cta, setCta] = useState("Take the free 5-minute UPSC Readiness Assessment.");
  const [referenceMaterial, setReferenceMaterial] = useState("");
  const [fetchWikimedia, setFetchWikimedia] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");

  const [generating, setGenerating] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [history, setHistory] = useState<ContentDraft[]>([]);
  const [selected, setSelected] = useState<ContentDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [leftTab, setLeftTab] = useState<"formats" | "drafts" | "calendar">("drafts");
  const [copied, setCopied] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const rows = await apiFetch<ContentDraft[]>("/api/content/history");
      setHistory(rows);
      if (rows.length > 0 && !selected) {
        setSelected(rows[0]);
      }
    } catch {
      // handled gracefully by empty state
    } finally {
      setHistoryLoading(false);
    }
  }, [selected]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    try {
      const draft = await apiFetch<ContentDraft>("/api/content/generate", {
        method: "POST",
        body: JSON.stringify({
          topic,
          target_audience: targetAudience,
          content_format: contentFormat,
          language,
          tone,
          content_length: contentLength,
          target_keyword: targetKeyword,
          cta,
          reference_material: referenceMaterial,
          fetch_wikimedia: fetchWikimedia,
          scheduled_date: scheduledDate || null,
          save_draft: true,
        }),
      });
      setSelected(draft);
      setEditing(false);
      setHistory((prev) => [draft, ...prev]);
      toast({
        title: "Content draft generated",
        description: `Mode: ${
          draft.generation_mode === "ollama_live" ? "Live Local AI" : "Template Demo Fallback"
        }. Fact review required before publishing.`,
      });
    } catch (err) {
      toast({
        title: "Generation error",
        description: err instanceof Error ? err.message : "Failed to generate content",
        variant: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleReviewStatus = async (status: "approved" | "rejected") => {
    if (!selected) return;
    try {
      const updated = await apiFetch<ContentDraft>(`/api/content/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ review_status: status }),
      });
      setSelected(updated);
      setHistory((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast({ title: `Draft marked ${status}` });
    } catch (err) {
      toast({ title: "Update failed", description: String(err), variant: "error" });
    }
  };

  const handleSaveEdit = async () => {
    if (!selected) return;
    try {
      const updated = await apiFetch<ContentDraft>(`/api/content/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: editTitle, content_body: editBody }),
      });
      setSelected(updated);
      setHistory((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditing(false);
      toast({ title: "Draft saved" });
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "error" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/content/${id}`, { method: "DELETE" });
      const remaining = history.filter((h) => h.id !== id);
      setHistory(remaining);
      if (selected?.id === id) setSelected(remaining[0] || null);
      toast({ title: "Draft deleted" });
    } catch (err) {
      toast({ title: "Delete failed", description: String(err), variant: "error" });
    }
  };

  const handleCopy = async () => {
    if (!selected) return;
    await navigator.clipboard.writeText(`# ${selected.title}\n\n${selected.content_body}`);
    setCopied(true);
    toast({ title: "Copied Markdown to clipboard" });
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI content studio"
        description="Draft multi-format UPSC acquisition & lifecycle content via local Ollama with transparent template fallback and mandatory editorial review."
        actions={
          <a
            href={`${apiBaseUrl}/api/content/export/csv`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium hover:bg-elevated"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        }
      />

      {/* 3-Column Desktop Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* LEFT: Soft Lavender Navigation Panel */}
        <Card className="lg:col-span-3 bg-sidebar/90">
          <CardHeader className="pb-2">
            <div className="inline-flex w-full rounded-xl border border-border bg-surface p-1 text-[11px]">
              {(
                [
                  { id: "drafts", label: `Drafts (${history.length})` },
                  { id: "formats", label: "Formats" },
                  { id: "calendar", label: "Calendar" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`flex-1 rounded-lg px-2 py-1 font-medium transition-all ${
                    leftTab === t.id
                      ? "bg-primary text-white shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="max-h-[620px] overflow-y-auto space-y-2 pt-1">
            {leftTab === "formats" &&
              CONTENT_FORMATS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setContentFormat(f)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-all ${
                    contentFormat === f
                      ? "bg-surface font-semibold text-foreground shadow-soft"
                      : "text-muted-foreground hover:bg-surface/70 hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PastelIcon tone={FORMAT_TONES[f] || "indigo"} size="sm">
                      <Sparkles className="h-3.5 w-3.5" />
                    </PastelIcon>
                    <span className="truncate">{f}</span>
                  </div>
                  {contentFormat === f && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-coral" />
                  )}
                </button>
              ))}

            {leftTab === "drafts" && (
              <>
                {historyLoading && (
                  <div className="space-y-2">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                )}
                {!historyLoading && history.length === 0 && (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No saved drafts yet.
                  </div>
                )}
                {!historyLoading &&
                  history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setEditing(false);
                      }}
                      className={`w-full rounded-xl p-3 text-left text-xs transition-all ${
                        selected?.id === item.id
                          ? "bg-surface shadow-soft ring-1 ring-primary/20"
                          : "bg-surface/65 hover:bg-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[10px] font-medium text-muted-foreground">
                          {item.content_format}
                        </span>
                        <Badge
                          variant={
                            item.review_status === "approved"
                              ? "success"
                              : item.review_status === "rejected"
                              ? "destructive"
                              : "warning"
                          }
                          className="px-1.5 py-0 text-[10px]"
                        >
                          {item.review_status.replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="mt-1 line-clamp-2 font-semibold text-foreground">
                        {item.title}
                      </div>
                    </button>
                  ))}
              </>
            )}

            {leftTab === "calendar" &&
              history
                .slice()
                .sort((a, b) =>
                  (a.scheduled_date || "9999").localeCompare(b.scheduled_date || "9999")
                )
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelected(item)}
                    className="w-full rounded-lg border border-border bg-elevated/25 p-2.5 text-left text-xs hover:bg-elevated/60"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-primary-accent">
                      <Calendar className="h-3 w-3" />
                      {item.scheduled_date || "Unscheduled"}
                    </div>
                    <div className="mt-1 line-clamp-1 font-medium text-foreground">
                      {item.title}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{item.content_format}</div>
                  </button>
                ))}
          </CardContent>
        </Card>

        {/* CENTER: Generation Form + Editable Preview */}
        <div className="lg:col-span-6 space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary-accent" /> Generation brief
              </CardTitle>
              <CardDescription>
                Configure topic, format, language, and optional reference notes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-medium text-foreground">UPSC Topic</label>
                    <Input
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="font-medium text-foreground">Content Format</label>
                    <Select
                      value={contentFormat}
                      onChange={(e) => setContentFormat(e.target.value)}
                      className="mt-1"
                    >
                      {CONTENT_FORMATS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="font-medium text-foreground">Language</label>
                    <Select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="mt-1"
                    >
                      <option value="English">English</option>
                      <option value="Hinglish">Hinglish</option>
                      <option value="Hindi">Hindi</option>
                    </Select>
                  </div>
                  <div>
                    <label className="font-medium text-foreground">Length</label>
                    <Select
                      value={contentLength}
                      onChange={(e) => setContentLength(e.target.value)}
                      className="mt-1"
                    >
                      <option value="Short">Short</option>
                      <option value="Medium">Medium</option>
                      <option value="Long">Long</option>
                    </Select>
                  </div>
                  <div>
                    <label className="font-medium text-foreground">Schedule Date</label>
                    <Input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <CollapsibleSection title="Audience, tone, CTA & reference notes">
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="font-medium">Target Audience</label>
                        <Input
                          value={targetAudience}
                          onChange={(e) => setTargetAudience(e.target.value)}
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="font-medium">Tone</label>
                        <Input value={tone} onChange={(e) => setTone(e.target.value)} className="mt-1" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="font-medium">Target Keyword</label>
                        <Input
                          value={targetKeyword}
                          onChange={(e) => setTargetKeyword(e.target.value)}
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="font-medium">Call to Action (CTA)</label>
                        <Input value={cta} onChange={(e) => setCta(e.target.value)} className="mt-1" />
                      </div>
                    </div>
                    <div>
                      <label className="font-medium">Reference Material / PIB Notes</label>
                      <Textarea
                        value={referenceMaterial}
                        onChange={(e) => setReferenceMaterial(e.target.value)}
                        placeholder="Paste authorized syllabus notes or factual points..."
                        className="mt-1 min-h-[64px]"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fetchWikimedia}
                        onChange={(e) => setFetchWikimedia(e.target.checked)}
                      />
                      Attach Wikimedia public summary (when external research is enabled in Settings)
                    </label>
                  </div>
                </CollapsibleSection>

                <div className="flex gap-2">
                  <Button type="submit" disabled={generating} className="flex-1">
                    <Sparkles className="h-4 w-4" />
                    {generating ? "Generating Draft..." : "Generate Draft"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={generating}
                    onClick={() => handleGenerate()}
                    title="Regenerate draft"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Document Editor / Preview */}
          <Card>
            {generating ? (
              <CardContent className="space-y-3 py-8">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-32 w-full" />
              </CardContent>
            ) : selected ? (
              <>
                <CardHeader className="border-b border-border pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <GenerationModeBadge
                        mode={selected.generation_mode}
                        model={selected.model_used}
                      />
                      <Badge variant="outline">{selected.content_format}</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditTitle(selected.title);
                          setEditBody(selected.content_body);
                          setEditing((v) => !v);
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" /> {editing ? "Preview" : "Edit"}
                      </Button>
                      <Button size="sm" variant="coral" onClick={handleCopy}>
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          downloadTextFile(
                            `content-${selected.id}.md`,
                            `# ${selected.title}\n\n${selected.content_body}\n\nCTA: ${selected.cta}`,
                            "text/markdown"
                          )
                        }
                      >
                        <FileDown className="h-3.5 w-3.5" /> .MD
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="mt-2 text-base">{selected.title}</CardTitle>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="rounded-xl border border-yellow/40 bg-pastel-yellow px-3.5 py-2.5 text-[11px] text-foreground/90">
                    <strong className="font-semibold">Editorial Verification Required:</strong>{" "}
                    {selected.fact_check_notice}
                  </div>

                  {editing ? (
                    <div className="space-y-3">
                      <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                      <Textarea
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        className="min-h-[300px] font-mono text-xs leading-relaxed"
                      />
                      <Button size="sm" onClick={handleSaveEdit}>
                        <Save className="h-3.5 w-3.5" /> Save Changes
                      </Button>
                    </div>
                  ) : (
                    <div className="max-h-[460px] overflow-y-auto pr-2">
                      <MarkdownViewer content={selected.content_body} />
                    </div>
                  )}

                  {/* Regional Audio Voiceover Studio Extension */}
                  <div className="rounded-2xl border border-border bg-elevated p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4 text-primary-accent" />
                        <span className="text-xs font-semibold text-foreground">
                          Audio Voiceover Studio (Sarvam bulbul:v3)
                        </span>
                      </div>
                      <Badge variant="default">Multilingual Voiceover</Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <LanguageSelector
                        id="content-voice-lang"
                        label="Target Voiceover Language"
                        value={voiceLang}
                        onChange={(v) => {
                          setVoiceLang(v);
                          setVoiceAudio(null);
                        }}
                        languages={languages}
                        disableUnsupportedTts
                      />
                      <div className="space-y-1.5">
                        <label htmlFor="content-voice-speaker" className="text-xs font-medium text-foreground">
                          Voice Speaker
                        </label>
                        <Select
                          id="content-voice-speaker"
                          value={voiceSpeaker}
                          onChange={(e) => setVoiceSpeaker(e.target.value)}
                        >
                          {speakers.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.label} — {sp.style}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={voiceLoading}
                        onClick={async () => {
                          setVoiceLoading(true);
                          setVoiceAudio(null);
                          try {
                            const plainBody = `${selected.title}. ${selected.content_body}`
                              .replace(/[#*_`>-]/g, " ")
                              .replace(/\s+/g, " ")
                              .trim()
                              .slice(0, 1800);
                            let scriptToSpeak = plainBody;
                            if (voiceLang !== "en-IN") {
                              const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                                method: "POST",
                                body: JSON.stringify({
                                  text: plainBody,
                                  source_language_code: "en-IN",
                                  target_language_code: voiceLang,
                                  style: "conversational",
                                  session_id: getVoiceSessionId(),
                                }),
                              });
                              scriptToSpeak = tr.translated_text || plainBody;
                            }
                            setTranslatedVoiceScript(scriptToSpeak);
                            const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
                              method: "POST",
                              body: JSON.stringify({
                                text: scriptToSpeak,
                                language_code: voiceLang,
                                speaker: voiceSpeaker,
                                feature_area: "content_audio_studio",
                                session_id: getVoiceSessionId(),
                              }),
                            });
                            setVoiceAudio(tts);
                          } catch (err) {
                            toast({
                              title: "Voiceover synthesis failed",
                              description: err instanceof Error ? err.message : "Error",
                              variant: "error",
                            });
                          } finally {
                            setVoiceLoading(false);
                          }
                        }}
                      >
                        {voiceLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span>{voiceLoading ? "Preparing Audio..." : "Localize & Generate Voiceover"}</span>
                      </Button>
                    </div>

                    {translatedVoiceScript && (
                      <div className="rounded-xl border border-border bg-surface p-2.5 text-[11px] text-muted-foreground max-h-24 overflow-y-auto">
                        {translatedVoiceScript}
                      </div>
                    )}

                    {voiceAudio && (
                      <VoiceAudioPlayer
                        audioBase64={voiceAudio.audio_base64}
                        mimeType={voiceAudio.audio_mime_type}
                        fallbackText={translatedVoiceScript || selected.title}
                        languageCode={voiceLang}
                        providerMode={voiceAudio.provider_mode}
                        durationSeconds={voiceAudio.duration_seconds}
                        label={`${selected.content_format} (${voiceLang})`}
                        featureArea="content_audio_studio"
                      />
                    )}
                  </div>
                </CardContent>
              </>
            ) : (
              <EmptyState
                title="No content draft selected"
                description="Use the Generation Brief above to draft a new UPSC content asset."
              />
            )}
          </Card>
        </div>

        {/* RIGHT: Keywords, Metadata & Review Status */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle>Metadata &amp; review</CardTitle>
            <CardDescription>Distribution context &amp; editorial sign-off</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {selected ? (
              <>
                <div className="rounded-lg border border-border bg-elevated/40 p-3 space-y-1.5">
                  <div className="text-[11px] text-muted-foreground">Human Review Status</div>
                  <Badge
                    variant={
                      selected.review_status === "approved"
                        ? "success"
                        : selected.review_status === "rejected"
                        ? "destructive"
                        : "warning"
                    }
                  >
                    {selected.review_status.replace("_", " ")}
                  </Badge>
                  <div className="pt-2 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 border-mint/40 hover:bg-pastel-mint"
                      onClick={() => handleReviewStatus("approved")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 border-destructive/30 hover:bg-pastel-coral"
                      onClick={() => handleReviewStatus("rejected")}
                    >
                      <XCircle className="h-3.5 w-3.5 text-destructive" /> Reject
                    </Button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">Generation Engine</div>
                  <div className="font-medium text-foreground">
                    {selected.generation_mode === "ollama_live"
                      ? `Live Ollama (${selected.model_used})`
                      : "Deterministic Template Fallback (Offline Demo)"}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">Suggested Channel</div>
                  <div className="font-medium text-foreground">{selected.suggested_channel}</div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">Target Audience</div>
                  <div className="text-foreground">{selected.target_audience}</div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-muted-foreground">Keywords</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.keywords.map((k, idx) => (
                      <Badge key={idx} variant="secondary">
                        {k}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">CTA</div>
                  <div className="text-muted-foreground">{selected.cta}</div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">Sources &amp; References</div>
                  <ul className="space-y-1 text-[11px] text-muted-foreground">
                    {selected.source_references.map((s, idx) => (
                      <li key={idx}>• {s}</li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full text-destructive hover:bg-destructive/10"
                  onClick={() => handleDelete(selected.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Draft
                </Button>
              </>
            ) : (
              <div className="text-muted-foreground">Select a draft to inspect metadata.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

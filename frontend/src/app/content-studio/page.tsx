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
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAppContext } from "@/components/providers";
import { ContentDraft, apiFetch, useApiBaseUrl } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { EmptyState, GenerationModeBadge } from "@/components/ui/StateBanners";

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
];

export default function ContentStudioPage() {
  const apiBaseUrl = useApiBaseUrl();
  const { toast } = useAppContext();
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
  const [history, setHistory] = useState<ContentDraft[]>([]);
  const [selected, setSelected] = useState<ContentDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [activeTab, setActiveTab] = useState<"history" | "calendar">("history");
  const [copied, setCopied] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await apiFetch<ContentDraft[]>("/api/content/history");
      setHistory(rows);
      if (rows.length > 0 && !selected) {
        setSelected(rows[0]);
      }
    } catch {
      // ignore initial error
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
        description: `Mode: ${draft.generation_mode} (requires human fact review).`,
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">AI Content Studio</h2>
          <p className="text-xs text-muted-foreground">
            Multi-format UPSC acquisition &amp; lifecycle content generator via local Ollama with transparent template fallback.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`${apiBaseUrl}/api/content/export/csv`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="h-3.5 w-3.5" /> Export All CSV
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Content Brief
            </CardTitle>
            <CardDescription>
              All 10 formats enforce human editorial fact-checking before publication.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3">
              <div>
                <label className="text-xs font-medium">UPSC Topic</label>
                <Input value={topic} onChange={(e) => setTopic(e.target.value)} required className="mt-1" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Content Format</label>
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
                <div>
                  <label className="text-xs font-medium">Language</label>
                  <Select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1">
                    <option value="English">English</option>
                    <option value="Hinglish">Hinglish</option>
                    <option value="Hindi">Hindi</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Target Audience</label>
                  <Input value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium">Length</label>
                  <Select value={contentLength} onChange={(e) => setContentLength(e.target.value)} className="mt-1">
                    <option value="Short">Short</option>
                    <option value="Medium">Medium</option>
                    <option value="Long">Long</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Tone</label>
                  <Input value={tone} onChange={(e) => setTone(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium">Target Keyword</label>
                  <Input value={targetKeyword} onChange={(e) => setTargetKeyword(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Call to Action (CTA)</label>
                  <Input value={cta} onChange={(e) => setCta(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium">Calendar Schedule Date</label>
                  <Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Optional Reference Material / PIB Notes</label>
                <Textarea
                  value={referenceMaterial}
                  onChange={(e) => setReferenceMaterial(e.target.value)}
                  placeholder="Paste authorized syllabus notes, PIB excerpt, or factual points..."
                  className="mt-1 min-h-[70px]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={fetchWikimedia}
                  onChange={(e) => setFetchWikimedia(e.target.checked)}
                  className="rounded border-input"
                />
                Attach Wikimedia public summary (requires external research enabled in Settings)
              </label>

              <div className="flex gap-2 pt-1">
                <Button type="submit" disabled={generating} className="flex-1">
                  <Sparkles className="h-4 w-4" />
                  {generating ? "Generating..." : "Generate Draft"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={generating}
                  onClick={() => handleGenerate()}
                  title="Regenerate with current settings"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right Preview & Editor */}
        <Card className="lg:col-span-7 flex flex-col">
          {selected ? (
            <>
              <CardHeader className="border-b pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <GenerationModeBadge mode={selected.generation_mode} model={selected.model_used} />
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
                    <Badge variant="outline">{selected.content_format}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                    <Button size="sm" variant="outline" onClick={handleCopy}>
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
                <CardDescription>
                  Channel: {selected.suggested_channel} · Audience: {selected.target_audience}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1 space-y-4 pt-4">
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-muted-foreground">
                  <strong className="text-foreground">Editorial Verification Required:</strong>{" "}
                  {selected.fact_check_notice}
                </div>

                {editing ? (
                  <div className="space-y-3">
                    <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                    <Textarea
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="min-h-[280px] font-mono text-xs"
                    />
                    <Button size="sm" onClick={handleSaveEdit}>
                      <Save className="h-3.5 w-3.5" /> Save Changes
                    </Button>
                  </div>
                ) : (
                  <div className="max-h-[420px] overflow-y-auto pr-1">
                    <MarkdownViewer content={selected.content_body} />
                  </div>
                )}

                <div className="border-t pt-3 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {selected.keywords.map((k, idx) => (
                      <Badge key={idx} variant="secondary">{k}</Badge>
                    ))}
                  </div>
                  <div className="text-muted-foreground">
                    <strong>Sources:</strong> {selected.source_references.join(" · ")}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleReviewStatus("approved")}>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Approve Draft
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleReviewStatus("rejected")}>
                        <XCircle className="h-3.5 w-3.5 text-rose-500" /> Reject Draft
                      </Button>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(selected.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" /> Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
            <EmptyState
              title="No content draft selected"
              description="Fill the Content Brief on the left to generate a multi-format UPSC draft."
            />
          )}
        </Card>
      </div>

      {/* History & Content Calendar */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Content History &amp; Editorial Calendar</CardTitle>
            <CardDescription>Review, schedule, and approve generated assets</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={activeTab === "history" ? "default" : "outline"}
              onClick={() => setActiveTab("history")}
            >
              All Drafts ({history.length})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "calendar" ? "default" : "outline"}
              onClick={() => setActiveTab("calendar")}
            >
              <Calendar className="h-3.5 w-3.5" /> Content Calendar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activeTab === "history" ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    setEditing(false);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors hover:bg-muted/50 ${
                    selected?.id === item.id ? "border-primary bg-primary/5" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{item.content_format}</Badge>
                    <Badge
                      variant={
                        item.review_status === "approved"
                          ? "success"
                          : item.review_status === "rejected"
                          ? "destructive"
                          : "warning"
                      }
                    >
                      {item.review_status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="mt-2 line-clamp-2 text-xs font-semibold">{item.title}</div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {item.language} · {item.generation_mode}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {history
                .slice()
                .sort((a, b) => (a.scheduled_date || "9999").localeCompare(b.scheduled_date || "9999"))
                .map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs hover:bg-muted/40"
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary" className="font-mono">
                        {item.scheduled_date || "Unscheduled"}
                      </Badge>
                      <div>
                        <div className="font-semibold">{item.title}</div>
                        <div className="text-muted-foreground">
                          {item.content_format} · {item.suggested_channel}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        item.review_status === "approved"
                          ? "success"
                          : item.review_status === "rejected"
                          ? "destructive"
                          : "warning"
                      }
                    >
                      {item.review_status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

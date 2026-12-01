"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, Plus, Radar, Save, ShieldCheck } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { apiFetch } from "@/lib/api";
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
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

interface ResearchSource {
  id: number;
  claim_topic: string;
  observation: string;
  source_url: string;
  research_date: string;
  verification_status: "verified_public" | "needs_verification" | "template_placeholder";
  confidence_or_limitation: string;
}

interface Competitor {
  id: number;
  name: string;
  slug: string;
  target_audience: string;
  product_positioning: string;
  educational_offerings: string[];
  ai_features: string;
  personalization_level: string;
  content_strategy: string;
  acquisition_channels: string[];
  pricing_summary: string;
  differentiation_opportunities: string;
  sources: ResearchSource[];
}

export default function CompetitorsPage() {
  const { toast } = useAppContext();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [selected, setSelected] = useState<Competitor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Add source form
  const [claimTopic, setClaimTopic] = useState("");
  const [observation, setObservation] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [status, setStatus] = useState<"verified_public" | "needs_verification" | "template_placeholder">("needs_verification");
  const [limitation, setLimitation] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Competitor[]>("/api/competitors");
      setCompetitors(data);
      setSelected((prev) => (prev ? data.find((c) => c.id === prev.id) || data[0] : data[0]));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load competitor intelligence");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveNotes = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await apiFetch<Competitor>(`/api/competitors/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({
          pricing_summary: selected.pricing_summary,
          differentiation_opportunities: selected.differentiation_opportunities,
          ai_features: selected.ai_features,
          content_strategy: selected.content_strategy,
        }),
      });
      setCompetitors((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
      toast({ title: "Research template updated" });
    } catch (e) {
      toast({ title: "Save failed", description: String(e), variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      await apiFetch(`/api/competitors/${selected.id}/sources`, {
        method: "POST",
        body: JSON.stringify({
          claim_topic: claimTopic,
          observation,
          source_url: sourceUrl,
          research_date: today,
          verification_status: status,
          confidence_or_limitation: limitation,
        }),
      });
      setClaimTopic("");
      setObservation("");
      setSourceUrl("");
      setLimitation("");
      toast({ title: "Source citation logged" });
      load();
    } catch (err) {
      toast({ title: "Add source failed", description: String(err), variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitor intelligence"
        description="Structured comparison across SuperKalam, Unacademy, Physics Wallah, Testbook, StudyIQ, and Vision IAS."
      />

      <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-pastel-mint px-4 py-2.5 text-xs text-foreground/85">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
        <span>
          <strong className="font-semibold text-foreground">Evidence-First Research Policy:</strong> No fabricated student counts, revenues, or unverified pricing. Unconfirmed cells use editable templates with explicit source URLs and limitations.
        </span>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && (
        <>
          {/* Summary Matrix */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-primary" /> Landscape overview
              </CardTitle>
              <CardDescription>Select any platform below to inspect logged sources or edit research notes</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Platform</th>
                    <th className="py-2 px-3 font-medium">Positioning</th>
                    <th className="py-2 px-3 font-medium">AI &amp; Personalization</th>
                    <th className="py-2 px-3 font-medium">Primary Channels</th>
                    <th className="py-2 pl-3 font-medium">Sources</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {competitors.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className={`cursor-pointer transition-colors hover:bg-elevated/60 ${
                        selected?.id === c.id ? "bg-primary/10" : ""
                      }`}
                    >
                      <td className="py-3 pr-3 font-semibold text-foreground">{c.name}</td>
                      <td className="py-3 px-3 text-muted-foreground max-w-xs">{c.product_positioning}</td>
                      <td className="py-3 px-3 text-muted-foreground max-w-xs">{c.personalization_level}</td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {c.acquisition_channels.slice(0, 3).map((ch) => (
                            <Badge key={ch} variant="outline">{ch}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pl-3 tabular-nums">
                        <Badge variant="secondary">{c.sources.length} logged</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {selected && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>{selected.name} — Editable Research Template</CardTitle>
                  <CardDescription>Target Audience: {selected.target_audience}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <label className="font-medium">Offerings</label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {selected.educational_offerings.map((o) => (
                        <Badge key={o} variant="secondary">{o}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="font-medium">AI Features</label>
                    <Textarea
                      value={selected.ai_features}
                      onChange={(e) => setSelected({ ...selected, ai_features: e.target.value })}
                      className="mt-1 min-h-[65px]"
                    />
                  </div>
                  <div>
                    <label className="font-medium">Content Strategy</label>
                    <Textarea
                      value={selected.content_strategy}
                      onChange={(e) => setSelected({ ...selected, content_strategy: e.target.value })}
                      className="mt-1 min-h-[65px]"
                    />
                  </div>
                  <div>
                    <label className="font-medium">Public Pricing Notes (Verify Before Citing)</label>
                    <Textarea
                      value={selected.pricing_summary}
                      onChange={(e) => setSelected({ ...selected, pricing_summary: e.target.value })}
                      className="mt-1 min-h-[65px]"
                    />
                  </div>
                  <div>
                    <label className="font-medium">SuperKalam Differentiation Opportunity</label>
                    <Textarea
                      value={selected.differentiation_opportunities}
                      onChange={(e) =>
                        setSelected({ ...selected, differentiation_opportunities: e.target.value })
                      }
                      className="mt-1 min-h-[65px]"
                    />
                  </div>
                  <Button size="sm" onClick={handleSaveNotes} disabled={saving}>
                    <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Template Updates"}
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Source Citations &amp; Verification Log ({selected.name})</CardTitle>
                  <CardDescription>Every external claim records URL, date, status, and limitation</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {selected.sources.map((src) => (
                      <div key={src.id} className="rounded-lg border border-border bg-elevated/50 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{src.claim_topic}</span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="font-mono tabular-nums">{src.research_date}</Badge>
                            <Badge
                              variant={
                                src.verification_status === "verified_public" ? "success" : "warning"
                              }
                            >
                              {src.verification_status.replace("_", " ")}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-muted-foreground">{src.observation}</p>
                        <div className="text-[11px] font-medium text-[#9B6E09] dark:text-[#F8CD59]">
                          Limitation: {src.confidence_or_limitation}
                        </div>
                        {src.source_url && (
                          <a
                            href={src.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                          >
                            {src.source_url} <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddSource} className="space-y-2.5 border-t pt-3">
                    <div className="font-semibold">Log New Verification Source</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input
                        placeholder="Claim topic (e.g. Mains Test Pricing)"
                        value={claimTopic}
                        onChange={(e) => setClaimTopic(e.target.value)}
                        required
                      />
                      <Select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as ResearchSource["verification_status"])}
                      >
                        <option value="verified_public">Verified Public</option>
                        <option value="needs_verification">Needs Verification</option>
                        <option value="template_placeholder">Template Placeholder</option>
                      </Select>
                    </div>
                    <Input
                      placeholder="Source URL (https://...)"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                    />
                    <Textarea
                      placeholder="Observed factual note..."
                      value={observation}
                      onChange={(e) => setObservation(e.target.value)}
                      required
                      className="min-h-[55px]"
                    />
                    <Input
                      placeholder="Confidence level or limitation..."
                      value={limitation}
                      onChange={(e) => setLimitation(e.target.value)}
                      required
                    />
                    <Button type="submit" size="sm" variant="outline">
                      <Plus className="h-3.5 w-3.5" /> Add Source Record
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

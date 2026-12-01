"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText, Printer, Sparkles } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { apiFetch, useApiBaseUrl } from "@/lib/api";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Select } from "@/components/ui/primitives";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { EmptyState, SyntheticDataBanner } from "@/components/ui/StateBanners";

interface ReportItem {
  id: number;
  title: string;
  report_type: "daily" | "weekly" | "monthly" | "teardown";
  period_start: string;
  period_end: string;
  summary: string;
  markdown_content: string;
  recommendations: string[];
  is_synthetic: boolean;
  created_at: string;
}

export default function ReportsPage() {
  const apiBaseUrl = useApiBaseUrl();
  const { toast } = useAppContext();
  const [reportType, setReportType] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [selected, setSelected] = useState<ReportItem | null>(null);
  const [generating, setGenerating] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const data = await apiFetch<ReportItem[]>("/api/reports");
      setReports(data);
      if (data.length > 0 && !selected) setSelected(data[0]);
    } catch {
      // ignore
    }
  }, [selected]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await apiFetch<ReportItem>("/api/reports/generate", {
        method: "POST",
        body: JSON.stringify({ report_type: reportType }),
      });
      setReports((prev) => [created, ...prev]);
      setSelected(created);
      toast({ title: `${reportType.toUpperCase()} report generated` });
    } catch (e) {
      toast({ title: "Generation failed", description: String(e), variant: "error" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <SyntheticDataBanner
        title="Growth Reporting Engine (Synthetic Snapshot)"
        subtitle="Generates daily, weekly, and monthly executive reports directly from calculated SQLite dataset metrics."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Growth Reports &amp; Exports</h2>
          <p className="text-xs text-muted-foreground">
            Export acquisition, funnel, retention, and experiment summaries in Markdown, CSV, or print-ready format.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as "daily" | "weekly" | "monthly")}
            className="w-36"
          >
            <option value="daily">Daily Report</option>
            <option value="weekly">Weekly Report</option>
            <option value="monthly">Monthly Report</option>
          </Select>
          <Button size="sm" onClick={handleGenerate} disabled={generating}>
            <Sparkles className="h-3.5 w-3.5" />
            {generating ? "Building..." : "Generate Report"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4 no-print">
          <CardHeader>
            <CardTitle>Saved Reports ({reports.length})</CardTitle>
            <CardDescription>Select a report to view or export</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[540px] overflow-y-auto">
            {reports.length === 0 ? (
              <EmptyState
                title="No reports generated yet"
                description="Click Generate Report above to compile a snapshot from current metrics."
              />
            ) : (
              reports.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelected(r)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition-colors hover:bg-muted/50 ${
                    selected?.id === r.id ? "border-primary bg-primary/8" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{r.report_type.toUpperCase()}</Badge>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {r.period_end}
                    </span>
                  </div>
                  <div className="mt-1.5 font-semibold line-clamp-2">{r.title}</div>
                  <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                    {r.summary}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          {selected ? (
            <>
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" /> {selected.title}
                  </CardTitle>
                  <div className="flex flex-wrap gap-1.5 no-print">
                    <a
                      href={`${apiBaseUrl}/api/reports/${selected.id}/export?format=markdown`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> .MD
                    </a>
                    <a
                      href={`${apiBaseUrl}/api/reports/${selected.id}/export?format=csv`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> .CSV
                    </a>
                    <Button size="sm" variant="outline" onClick={() => window.print()}>
                      <Printer className="h-3.5 w-3.5" /> Print
                    </Button>
                  </div>
                </div>
                <CardDescription>
                  Window: {selected.period_start} to {selected.period_end} · Synthetic Demonstration Data
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <MarkdownViewer content={selected.markdown_content} />
              </CardContent>
            </>
          ) : (
            <EmptyState
              title="Select or generate a growth report"
              description="Click 'Generate Report' to build a Markdown and CSV digest from current SQLite metrics."
            />
          )}
        </Card>
      </div>
    </div>
  );
}

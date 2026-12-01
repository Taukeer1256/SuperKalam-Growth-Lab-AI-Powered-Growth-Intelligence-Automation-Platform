"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Code2, Download, Play, ShieldAlert, Workflow } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { apiFetch } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

interface WorkflowItem {
  filename: string;
  name: string;
  description: string;
  safety_guardrail: string;
  exists: boolean;
  node_count: number;
  workflow_json: Record<string, unknown> | null;
}

interface AutomationLogItem {
  id: number;
  workflow_name: string;
  trigger_type: string;
  status: string;
  consent_verified: boolean;
  output_summary: string;
  created_at: string;
}

export default function AutomationsPage() {
  const { toast } = useAppContext();
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [logs, setLogs] = useState<AutomationLogItem[]>([]);
  const [selected, setSelected] = useState<WorkflowItem | null>(null);
  const [consentVerified, setConsentVerified] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [triggering, setTriggering] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ workflows: WorkflowItem[]; logs: AutomationLogItem[] }>(
        "/api/automations"
      );
      setWorkflows(res.workflows);
      setLogs(res.logs);
      if (res.workflows.length > 0 && !selected) setSelected(res.workflows[0]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load automations");
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSimulateTrigger = async (wfName: string) => {
    setTriggering(true);
    try {
      const log = await apiFetch<AutomationLogItem>("/api/automations/trigger", {
        method: "POST",
        body: JSON.stringify({
          workflow_name: wfName,
          trigger_type: "manual",
          consent_verified: consentVerified,
          payload: { demo_mode: true, triggered_from_ui: true },
        }),
      });
      setLogs((prev) => [log, ...prev]);
      toast({
        title: `Workflow status: ${log.status}`,
        description: log.output_summary,
        variant: log.status === "blocked_no_consent" ? "error" : "success",
      });
    } catch (e) {
      toast({ title: "Trigger failed", description: String(e), variant: "error" });
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth automations"
        description="Downloadable self-hosted n8n workflow blueprints, dry-run trigger simulator, and local guardrail logs."
      />

      <div className="flex items-center gap-2.5 rounded-2xl border border-yellow/40 bg-pastel-yellow px-4 py-2.5 text-xs text-foreground/85">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#9B6E09] dark:text-[#F8CD59]" />
        <span>
          <strong className="font-medium text-foreground">Human-in-the-Loop Automation Policy:</strong> n8n is optional for core usage. All 5 importable JSON blueprints use configurable environment URLs (zero hardcoded secrets) and block unverified auto-publishing or unconsented messaging.
        </span>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5">
            {workflows.map((wf) => (
              <Card
                key={wf.filename}
                onClick={() => setSelected(wf)}
                className={`cursor-pointer transition-colors hover:border-primary/40 ${
                  selected?.filename === wf.filename ? "border-primary/60 bg-primary/10" : ""
                }`}
              >
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold flex items-center gap-1.5">
                      <Workflow className="h-4 w-4 text-primary" /> {wf.name}
                    </span>
                    <Badge variant={wf.exists ? "success" : "destructive"} className="tabular-nums">
                      {wf.node_count} nodes
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{wf.description}</p>
                  <div className="text-[11px] font-medium text-success">{wf.safety_guardrail}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-7 space-y-5">
            {selected && (
              <Card>
                <CardHeader className="border-b">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-primary" /> {selected.filename}
                      </CardTitle>
                      <CardDescription>{selected.safety_guardrail}</CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!selected.workflow_json}
                        onClick={() =>
                          downloadTextFile(
                            selected.filename,
                            JSON.stringify(selected.workflow_json, null, 2),
                            "application/json"
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Download JSON
                      </Button>
                      <Button
                        size="sm"
                        disabled={triggering}
                        onClick={() => handleSimulateTrigger(selected.name)}
                      >
                        <Play className="h-3.5 w-3.5" /> Test Dry-Run
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={consentVerified}
                      onChange={(e) => setConsentVerified(e.target.checked)}
                    />
                    Simulate with verified user consent (`consent_verified={String(consentVerified)}`)
                  </label>
                  <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-elevated/60 p-3 font-mono text-[11px]">
                    {selected.workflow_json
                      ? JSON.stringify(selected.workflow_json, null, 2)
                      : "Workflow JSON file not found."}
                  </pre>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Automation Execution &amp; Guardrail Logs</CardTitle>
                <CardDescription>Recent simulated &amp; webhook runs stored in SQLite</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 max-h-64 overflow-y-auto">
                {logs.map((l) => (
                  <div key={l.id} className="flex items-start justify-between gap-3 rounded-lg border p-3 text-xs">
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> {l.workflow_name}
                      </div>
                      <div className="mt-1 text-muted-foreground">{l.output_summary}</div>
                    </div>
                    <Badge
                      variant={
                        l.status === "blocked_no_consent"
                          ? "destructive"
                          : l.status === "executed"
                          ? "success"
                          : "secondary"
                      }
                    >
                      {l.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

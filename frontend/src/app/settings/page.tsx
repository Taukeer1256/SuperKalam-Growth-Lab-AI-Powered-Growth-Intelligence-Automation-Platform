"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Cpu, Database, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { AIStatus, apiFetch } from "@/lib/api";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface SettingsPayload {
  app_name: string;
  app_env: string;
  demo_mode: boolean;
  read_only_mode: boolean;
  ai_provider: string;
  ollama_base_url: string;
  n8n_webhook_configured: boolean;
  settings: Array<{ key: string; value: string; description: string }>;
}

export default function SettingsPage() {
  const { toast } = useAppContext();
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [sysSettings, setSysSettings] = useState<SettingsPayload | null>(null);
  const [ollamaModel, setOllamaModel] = useState("qwen2.5:3b");
  const [externalResearch, setExternalResearch] = useState(false);
  const [reseeding, setReseeding] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ai, cfg] = await Promise.all([
        apiFetch<AIStatus>("/api/ai/status"),
        apiFetch<SettingsPayload>("/api/settings"),
      ]);
      setAiStatus(ai);
      setSysSettings(cfg);
      const m = cfg.settings.find((s) => s.key === "ollama_model")?.value;
      const ext = cfg.settings.find((s) => s.key === "enable_external_research")?.value;
      if (m) setOllamaModel(m);
      setExternalResearch(ext === "true");
    } catch (e) {
      toast({
        title: "Failed to load settings",
        description: e instanceof Error ? e.message : "Backend offline",
        variant: "error",
      });
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async () => {
    try {
      await apiFetch("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ key: "ollama_model", value: ollamaModel }),
      });
      await apiFetch("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          key: "enable_external_research",
          value: externalResearch ? "true" : "false",
        }),
      });
      toast({ title: "Settings saved", description: "Refreshed AI status check." });
      load();
    } catch (e) {
      toast({ title: "Save error", description: String(e), variant: "error" });
    }
  };

  const handleReseed = async () => {
    setReseeding(true);
    try {
      await apiFetch("/api/settings/reseed", { method: "POST" });
      toast({
        title: "Synthetic database re-seeded",
        description: "95-day dataset, 35 UPSC questions, and 15 proposed experiments reset.",
      });
    } catch (e) {
      toast({ title: "Reseed failed", description: String(e), variant: "error" });
    } finally {
      setReseeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">System Settings, AI &amp; Privacy Guardrails</h2>
        <p className="text-xs text-muted-foreground">
          Configure local Ollama model preference, external Wikimedia lookup toggle, and synthetic demo dataset state.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" /> Local Ollama AI Connection
            </CardTitle>
            <CardDescription>Zero paid API keys required — seamlessly falls back to demo mode offline</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {aiStatus && (
              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Active AI Mode</span>
                  <Badge variant={aiStatus.active_mode === "ollama_live" ? "success" : "warning"}>
                    {aiStatus.active_mode}
                  </Badge>
                </div>
                <div className="text-muted-foreground">{aiStatus.status_message}</div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  Endpoint: {aiStatus.ollama_base_url} · Model: {aiStatus.configured_model}
                </div>
              </div>
            )}

            <div>
              <label className="font-medium">Preferred Local Ollama Model</label>
              <Input
                value={ollamaModel}
                onChange={(e) => setOllamaModel(e.target.value)}
                placeholder="qwen2.5:3b"
                className="mt-1"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Run <code>ollama pull qwen2.5:3b</code> locally to activate live local LLM inference.
              </p>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={externalResearch}
                onChange={(e) => setExternalResearch(e.target.checked)}
              />
              Enable rate-limited Wikimedia public API lookups for Content Studio
            </label>

            <div className="flex gap-2">
              <Button size="sm" onClick={saveConfig}>
                <Save className="h-3.5 w-3.5" /> Save Settings
              </Button>
              <Button size="sm" variant="outline" onClick={load}>
                <RefreshCw className="h-3.5 w-3.5" /> Re-check Ollama
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" /> Demonstration Dataset &amp; Security
            </CardTitle>
            <CardDescription>
              Local SQLite storage (`growthlab.db`) with repeatable deterministic seeding
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {sysSettings && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border p-2.5">
                  <div className="text-muted-foreground">Demo Mode</div>
                  <div className="font-semibold">{String(sysSettings.demo_mode)}</div>
                </div>
                <div className="rounded-lg border p-2.5">
                  <div className="text-muted-foreground">n8n Webhook</div>
                  <div className="font-semibold">
                    {sysSettings.n8n_webhook_configured ? "Configured" : "Local Dry-Run"}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-emerald-500">
                <ShieldCheck className="h-4 w-4" /> Built-in Privacy &amp; Security Controls
              </div>
              <ul className="space-y-1 text-muted-foreground">
                <li>• Strict backend Pydantic validation + 1 MB request payload limit + rate limiting</li>
                <li>• Prompt-injection delimiter isolation on reference text &amp; Wikimedia summaries</li>
                <li>• Zero unnecessary PII collected on UPSC Readiness Assessment</li>
                <li>• Consent verification gate required before opt-in reminder queueing</li>
                <li>• Never exposes local Ollama API directly to public internet</li>
              </ul>
            </div>

            <Button size="sm" variant="outline" onClick={handleReseed} disabled={reseeding}>
              <RefreshCw className="h-3.5 w-3.5" />
              {reseeding ? "Reseeding SQLite..." : "Reset & Reseed 95-Day Synthetic Dataset"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

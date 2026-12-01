"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { ExperimentItem, apiFetch } from "@/lib/api";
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

export default function ExperimentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useAppContext();

  const [exp, setExp] = useState<ExperimentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<ExperimentItem>(`/api/experiments/${params.id}`);
      setExp(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load experiment");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exp) return;
    setSaving(true);
    try {
      const updated = await apiFetch<ExperimentItem>(`/api/experiments/${exp.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: exp.name,
          objective: exp.objective,
          problem_statement: exp.problem_statement,
          hypothesis: exp.hypothesis,
          funnel_stage: exp.funnel_stage,
          target_audience: exp.target_audience,
          primary_metric: exp.primary_metric,
          impact_score: exp.impact_score,
          confidence_score: exp.confidence_score,
          ease_score: exp.ease_score,
          estimated_cost: exp.estimated_cost,
          estimated_effort: exp.estimated_effort,
          execution_plan: exp.execution_plan,
          success_criteria: exp.success_criteria,
          owner: exp.owner,
          status: exp.status,
          results_summary: exp.results_summary,
          learnings: exp.learnings,
          next_steps: exp.next_steps,
        }),
      });
      setExp(updated);
      toast({ title: "Experiment updated", description: `ICE recalculated: ${updated.ice_score}` });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!exp) return;
    try {
      await apiFetch(`/api/experiments/${exp.id}`, { method: "DELETE" });
      toast({ title: "Experiment deleted" });
      router.push("/experiments");
    } catch (err) {
      toast({ title: "Delete failed", description: String(err), variant: "error" });
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error || !exp) return <ErrorState message={error || "Not found"} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/experiments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Growth Experiments
        </Link>
      </div>

      <PageHeader
        title={exp.name}
        description={
          exp.is_proposed_only
            ? "Proposed growth hypothesis — not yet executed on live traffic."
            : "Active or analyzed experiment record."
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="default" className="tabular-nums">
              ICE: {exp.impact_score * exp.confidence_score * exp.ease_score}
            </Badge>
            <Badge variant={exp.status === "Proposed" ? "warning" : "success"}>{exp.status}</Badge>
            <Button size="sm" variant="destructive" onClick={handleDelete}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Hypothesis &amp; scoring configuration</CardTitle>
          <CardDescription>Edit ICE inputs, owner assumptions, and learnings below</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="font-medium">Experiment Name</label>
                <Input
                  value={exp.name}
                  onChange={(e) => setExp({ ...exp, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Status</label>
                <Select
                  value={exp.status}
                  onChange={(e) =>
                    setExp({ ...exp, status: e.target.value as ExperimentItem["status"] })
                  }
                  className="mt-1"
                >
                  {["Proposed", "Designing", "Running", "Analyzed", "Archived"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="font-medium">Objective</label>
                <Textarea
                  value={exp.objective}
                  onChange={(e) => setExp({ ...exp, objective: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Problem Statement</label>
                <Textarea
                  value={exp.problem_statement}
                  onChange={(e) => setExp({ ...exp, problem_statement: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="font-medium">Hypothesis</label>
              <Textarea
                value={exp.hypothesis}
                onChange={(e) => setExp({ ...exp, hypothesis: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 rounded-lg border border-border bg-elevated/50 p-3.5 tabular-nums">
              <div>
                <label className="font-medium">Impact (1-10)</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={exp.impact_score}
                  onChange={(e) => setExp({ ...exp, impact_score: Number(e.target.value) || 1 })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Confidence (1-10)</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={exp.confidence_score}
                  onChange={(e) => setExp({ ...exp, confidence_score: Number(e.target.value) || 1 })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Ease (1-10)</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={exp.ease_score}
                  onChange={(e) => setExp({ ...exp, ease_score: Number(e.target.value) || 1 })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Est. Cost (INR)</label>
                <Input
                  type="number"
                  value={exp.estimated_cost}
                  onChange={(e) => setExp({ ...exp, estimated_cost: Number(e.target.value) || 0 })}
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-center items-center">
                <span className="text-muted-foreground">ICE Score</span>
                <span className="text-2xl font-bold text-primary">
                  {exp.impact_score * exp.confidence_score * exp.ease_score}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="font-medium">Execution Plan</label>
                <Textarea
                  value={exp.execution_plan}
                  onChange={(e) => setExp({ ...exp, execution_plan: e.target.value })}
                  className="mt-1 min-h-[110px]"
                />
              </div>
              <div>
                <label className="font-medium">Success Criteria</label>
                <Textarea
                  value={exp.success_criteria}
                  onChange={(e) => setExp({ ...exp, success_criteria: e.target.value })}
                  className="mt-1 min-h-[110px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="font-medium">Results Summary</label>
                <Textarea
                  value={exp.results_summary}
                  onChange={(e) => setExp({ ...exp, results_summary: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Learnings</label>
                <Textarea
                  value={exp.learnings}
                  onChange={(e) => setExp({ ...exp, learnings: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="font-medium">Next Steps</label>
                <Textarea
                  value={exp.next_steps}
                  onChange={(e) => setExp({ ...exp, next_steps: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Experiment Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

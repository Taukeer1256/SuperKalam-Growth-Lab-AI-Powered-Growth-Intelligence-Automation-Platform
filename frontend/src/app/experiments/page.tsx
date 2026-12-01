"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowUpRight,
  Download,
  FlaskConical,
  Kanban,
  Plus,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/providers";
import { ExperimentItem, apiFetch, useApiBaseUrl } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PastelIcon,
  PastelTone,
  Select,
  SlideOverDrawer,
  Textarea,
} from "@/components/ui/primitives";
import { DashboardSkeleton, ErrorState, PageHeader } from "@/components/ui/StateBanners";

const STAGE_TONES: Record<string, PastelTone> = {
  Acquisition: "purple",
  Activation: "coral",
  Retention: "mint",
  Revenue: "yellow",
  Referral: "cyan",
};

const experimentSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters"),
  objective: z.string().min(3),
  problem_statement: z.string().min(3),
  hypothesis: z.string().min(3),
  funnel_stage: z.enum(["Acquisition", "Activation", "Retention", "Revenue", "Referral"]),
  target_audience: z.string().min(2),
  primary_metric: z.string().min(2),
  impact_score: z.coerce.number().min(1).max(10),
  confidence_score: z.coerce.number().min(1).max(10),
  ease_score: z.coerce.number().min(1).max(10),
  estimated_cost: z.coerce.number().min(0),
  estimated_effort: z.string().min(2),
  execution_plan: z.string().optional(),
  success_criteria: z.string().optional(),
  owner: z.string().min(2),
  status: z.enum(["Proposed", "Designing", "Running", "Analyzed", "Archived"]),
});

type ExperimentFormValues = z.infer<typeof experimentSchema>;

const STAGES = ["all", "Acquisition", "Activation", "Retention", "Revenue", "Referral"] as const;
const STATUSES = ["all", "Proposed", "Designing", "Running", "Analyzed", "Archived"] as const;
const KANBAN_STATUSES: Array<ExperimentItem["status"]> = [
  "Proposed",
  "Designing",
  "Running",
  "Analyzed",
];

function statusBadgeVariant(status: ExperimentItem["status"]) {
  if (status === "Running") return "success";
  if (status === "Designing") return "coral";
  if (status === "Analyzed") return "default";
  if (status === "Archived") return "outline";
  return "warning";
}

export default function ExperimentsPage() {
  const apiBaseUrl = useApiBaseUrl();
  const { toast } = useAppContext();
  const [items, setItems] = useState<ExperimentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<"table" | "kanban">("table");
  const [stageFilter, setStageFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("ice_score");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [showCreate, setShowCreate] = useState(false);
  const [drawerExp, setDrawerExp] = useState<ExperimentItem | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ExperimentFormValues>({
    resolver: zodResolver(experimentSchema),
    defaultValues: {
      funnel_stage: "Activation",
      impact_score: 8,
      confidence_score: 7,
      ease_score: 8,
      estimated_cost: 2000,
      estimated_effort: "1 week",
      owner: "Growth Intern (Proposed)",
      status: "Proposed",
    },
  });

  const watchI = Number(watch("impact_score") || 1);
  const watchC = Number(watch("confidence_score") || 1);
  const watchE = Number(watch("ease_score") || 1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        funnel_stage: stageFilter,
        status: statusFilter,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      if (search.trim()) qs.set("search", search.trim());
      const res = await apiFetch<ExperimentItem[]>(`/api/experiments?${qs.toString()}`);
      setItems(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load experiments");
    } finally {
      setLoading(false);
    }
  }, [stageFilter, statusFilter, search, sortBy, sortOrder]);

  useEffect(() => {
    load();
  }, [load]);

  const onCreate = async (values: ExperimentFormValues) => {
    try {
      await apiFetch<ExperimentItem>("/api/experiments", {
        method: "POST",
        body: JSON.stringify({
          ...values,
          secondary_metrics: [],
          results_summary: "Not yet executed — newly proposed experiment.",
          learnings: "",
          next_steps: "Review hypothesis and instrumentation before launch.",
        }),
      });
      toast({ title: "Experiment created", description: `${values.name} added to backlog.` });
      reset();
      setShowCreate(false);
      load();
    } catch (e) {
      toast({
        title: "Create failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "error",
      });
    }
  };

  const handleStatusChange = async (id: number, newStatus: ExperimentItem["status"]) => {
    try {
      const updated = await apiFetch<ExperimentItem>(`/api/experiments/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status: newStatus }),
      });
      setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
      if (drawerExp?.id === id) setDrawerExp(updated);
      toast({ title: `Moved to ${newStatus}` });
    } catch (e) {
      toast({ title: "Update failed", description: String(e), variant: "error" });
    }
  };

  const handleDelete = async (id: number, name: string) => {
    try {
      await apiFetch(`/api/experiments/${id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((it) => it.id !== id));
      if (drawerExp?.id === id) setDrawerExp(null);
      toast({ title: "Experiment deleted", description: name });
    } catch (e) {
      toast({ title: "Delete failed", description: String(e), variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth experiments"
        description="ICE-prioritized growth backlog (Impact × Confidence × Ease). All 15 seeded ideas remain Proposed—none are claimed as executed."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setView("table")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  view === "table"
                    ? "bg-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setView("kanban")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  view === "kanban"
                    ? "bg-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Kanban className="h-3.5 w-3.5" /> Kanban
              </button>
            </div>

            <a
              href={`${apiBaseUrl}/api/experiments/export/csv`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium hover:bg-elevated"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="h-3.5 w-3.5" /> New Experiment
            </Button>
          </>
        }
      />

      {/* Compact Fintech Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 shadow-soft">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filter experiments by name or hypothesis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 rounded-full"
          />
        </div>
        <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="w-36 h-9 rounded-full">
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All stages" : s}
            </option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 h-9 rounded-full">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All statuses" : s}
            </option>
          ))}
        </Select>
        <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="w-36 h-9 rounded-full">
          <option value="ice_score">Sort: ICE Score</option>
          <option value="impact_score">Sort: Impact</option>
          <option value="confidence_score">Sort: Confidence</option>
          <option value="ease_score">Sort: Ease</option>
        </Select>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full h-9"
          onClick={() => setSortOrder((o) => (o === "desc" ? "asc" : "desc"))}
        >
          {sortOrder === "desc" ? "High → Low" : "Low → High"}
        </Button>
      </div>

      {loading && <DashboardSkeleton />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && view === "table" && (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-elevated/40 text-muted-foreground">
                <tr>
                  <th className="py-2.5 px-3 font-medium w-12">#</th>
                  <th className="py-2.5 px-3 font-medium">Experiment &amp; Hypothesis</th>
                  <th className="py-2.5 px-3 font-medium">Stage</th>
                  <th className="py-2.5 px-3 font-medium text-center">I × C × E</th>
                  <th className="py-2.5 px-3 font-medium text-center">ICE</th>
                  <th className="py-2.5 px-3 font-medium">Primary KPI</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((exp, idx) => (
                  <tr
                    key={exp.id}
                    className="group transition-colors hover:bg-elevated/40"
                  >
                    <td className="py-2.5 px-3 font-mono text-muted-foreground tabular-nums">
                      {String(idx + 1).padStart(2, "0")}
                    </td>
                    <td className="py-2.5 px-3 max-w-sm">
                      <button
                        type="button"
                        onClick={() => setDrawerExp(exp)}
                        className="text-left font-semibold text-foreground hover:text-primary-accent hover:underline"
                      >
                        {exp.name}
                      </button>
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {exp.hypothesis}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="inline-flex items-center gap-2">
                        <PastelIcon tone={STAGE_TONES[exp.funnel_stage] || "indigo"} size="sm" className="h-6 w-6 rounded-md">
                          <FlaskConical className="h-3 w-3" />
                        </PastelIcon>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {exp.funnel_stage}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-muted-foreground">
                      {exp.impact_score} · {exp.confidence_score} · {exp.ease_score}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <Badge variant="default" className="font-mono font-semibold tabular-nums">
                        {exp.ice_score}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">{exp.primary_metric}</td>
                    <td className="py-2.5 px-3">
                      <Select
                        value={exp.status}
                        onChange={(e) =>
                          handleStatusChange(exp.id, e.target.value as ExperimentItem["status"])
                        }
                        className="h-7 w-28 px-2 py-0 text-[11px]"
                      >
                        {KANBAN_STATUSES.concat("Archived").map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/experiments/${exp.id}`}
                          aria-label={`Open full detail page for ${exp.name}`}
                          className="rounded p-1 text-muted-foreground hover:bg-elevated hover:text-foreground"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(exp.id, exp.name)}
                          aria-label={`Delete ${exp.name}`}
                          className="rounded p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {!loading && !error && view === "kanban" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_STATUSES.map((col) => {
            const colItems = items.filter((e) => e.status === col);
            return (
              <Card key={col} className="bg-sidebar/90 shadow-none">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CardTitle>{col}</CardTitle>
                      <Badge variant={statusBadgeVariant(col)}>{colItems.length}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {colItems.map((exp) => (
                    <div
                      key={exp.id}
                      className="rounded-2xl border border-border bg-surface p-3.5 text-xs space-y-2.5 shadow-soft transition-all hover:shadow-soft-hover hover:-translate-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <PastelIcon
                            tone={STAGE_TONES[exp.funnel_stage] || "indigo"}
                            size="sm"
                            className="h-6 w-6 rounded-lg"
                          >
                            <FlaskConical className="h-3 w-3" />
                          </PastelIcon>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {exp.funnel_stage}
                          </span>
                        </div>
                        <Badge variant="default" className="font-mono tabular-nums">
                          ICE {exp.ice_score}
                        </Badge>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerExp(exp)}
                        className="block text-left font-semibold text-foreground hover:text-primary-accent"
                      >
                        {exp.name}
                      </button>
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {exp.hypothesis}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-muted-foreground">{exp.estimated_effort}</span>
                        <Select
                          value={exp.status}
                          onChange={(e) =>
                            handleStatusChange(exp.id, e.target.value as ExperimentItem["status"])
                          }
                          className="h-7 w-28 px-2 py-0 text-[11px]"
                        >
                          {KANBAN_STATUSES.concat("Archived").map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  ))}
                  {colItems.length === 0 && (
                    <div className="rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted-foreground">
                      No experiments in {col}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Slide-Over Experiment Detail Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerExp)}
        onClose={() => setDrawerExp(null)}
        title={drawerExp?.name || "Experiment Detail"}
        subtitle={
          drawerExp
            ? `${drawerExp.funnel_stage} · Status: ${drawerExp.status} (${
                drawerExp.is_proposed_only ? "Proposed only — not executed" : "Active/Analyzed"
              })`
            : undefined
        }
      >
        {drawerExp && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="default" className="font-mono">
                  ICE {drawerExp.ice_score} ({drawerExp.impact_score}×{drawerExp.confidence_score}×{drawerExp.ease_score})
                </Badge>
                <Badge variant={statusBadgeVariant(drawerExp.status)}>{drawerExp.status}</Badge>
              </div>
              <Link
                href={`/experiments/${drawerExp.id}`}
                className="inline-flex items-center gap-1 font-medium text-primary-accent hover:underline"
              >
                Open Full Editor <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-lg border border-border bg-elevated/40 p-3.5 space-y-1.5">
              <div className="font-semibold text-foreground">Hypothesis</div>
              <p className="text-muted-foreground leading-relaxed">{drawerExp.hypothesis}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border p-3">
                <div className="text-[11px] text-muted-foreground">Primary KPI</div>
                <div className="mt-1 font-medium text-foreground">{drawerExp.primary_metric}</div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="text-[11px] text-muted-foreground">Expected Effort &amp; Cost</div>
                <div className="mt-1 font-medium text-foreground">
                  {drawerExp.estimated_effort} · {formatINR(drawerExp.estimated_cost)}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">Problem Statement</div>
              <p className="text-muted-foreground leading-relaxed">{drawerExp.problem_statement}</p>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">Execution Plan</div>
              <p className="whitespace-pre-line text-muted-foreground leading-relaxed">
                {drawerExp.execution_plan || "Pending detailed scoping."}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">Success Criteria</div>
              <p className="text-muted-foreground leading-relaxed">
                {drawerExp.success_criteria || "Define minimum detectable effect threshold."}
              </p>
            </div>

            <div className="rounded-lg border border-primary/25 bg-primary/8 p-3 space-y-1">
              <div className="font-semibold text-foreground">Next Action</div>
              <p className="text-muted-foreground">{drawerExp.next_steps}</p>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-primary-accent" />
                <CardTitle>Propose New Growth Experiment</CardTitle>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded p-1 hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit(onCreate)} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-medium">Experiment Name</label>
                    <Input {...register("name")} className="mt-1" placeholder="e.g. Interactive Polity PYQ Widget" />
                    {errors.name && <p className="mt-1 text-destructive">{errors.name.message}</p>}
                  </div>
                  <div>
                    <label className="font-medium">Funnel Stage</label>
                    <Select {...register("funnel_stage")} className="mt-1">
                      {STAGES.filter((s) => s !== "all").map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="font-medium">Objective</label>
                  <Input {...register("objective")} className="mt-1" />
                </div>

                <div>
                  <label className="font-medium">Problem Statement</label>
                  <Input {...register("problem_statement")} className="mt-1" />
                </div>

                <div>
                  <label className="font-medium">Hypothesis (If / Then / Because)</label>
                  <Textarea {...register("hypothesis")} className="mt-1 min-h-[70px]" />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-medium">Target Audience</label>
                    <Input {...register("target_audience")} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">Primary Metric</label>
                    <Input {...register("primary_metric")} className="mt-1" />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 rounded-lg border border-border bg-elevated/40 p-3">
                  <div>
                    <label className="font-medium">Impact (1-10)</label>
                    <Input type="number" min={1} max={10} {...register("impact_score")} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">Confidence (1-10)</label>
                    <Input type="number" min={1} max={10} {...register("confidence_score")} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">Ease (1-10)</label>
                    <Input type="number" min={1} max={10} {...register("ease_score")} className="mt-1" />
                  </div>
                  <div className="flex flex-col justify-center items-center">
                    <span className="text-[11px] text-muted-foreground">Computed ICE</span>
                    <span className="text-xl font-bold text-primary-accent tabular-nums">
                      {watchI * watchC * watchE}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="font-medium">Est. Cost (INR)</label>
                    <Input type="number" {...register("estimated_cost")} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">Est. Effort</label>
                    <Input {...register("estimated_effort")} className="mt-1" />
                  </div>
                  <div>
                    <label className="font-medium">Owner</label>
                    <Input {...register("owner")} className="mt-1" />
                  </div>
                </div>

                <div>
                  <label className="font-medium">Execution Plan</label>
                  <Textarea {...register("execution_plan")} className="mt-1 min-h-[65px]" />
                </div>

                <div>
                  <label className="font-medium">Success Criteria</label>
                  <Input {...register("success_criteria")} className="mt-1" />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Create Proposed Experiment"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

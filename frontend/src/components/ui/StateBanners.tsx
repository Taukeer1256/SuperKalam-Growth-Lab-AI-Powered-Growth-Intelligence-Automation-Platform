"use client";

import React from "react";
import { AlertCircle, Database, RefreshCw, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton } from "./primitives";

export function SyntheticDataBanner({
  title = "Synthetic Demonstration Mode",
  subtitle = "All analytics metrics below are calculated dynamically from the local 95-day synthetic SQLite dataset — not proprietary SuperKalam company metrics.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs">
      <div className="flex items-center gap-2.5">
        <Database className="h-4 w-4 shrink-0 text-amber-500" />
        <div>
          <span className="font-semibold text-foreground">{title}: </span>
          <span className="text-muted-foreground">{subtitle}</span>
        </div>
      </div>
      <Badge variant="warning">Independent Proof-of-Work</Badge>
    </div>
  );
}

export function GenerationModeBadge({
  mode,
  model,
}: {
  mode: string;
  model?: string;
}) {
  const isLive = mode === "ollama_live";
  return (
    <Badge variant={isLive ? "success" : "secondary"}>
      <Sparkles className="h-3 w-3" />
      {isLive
        ? `Local AI (${model || "Ollama"})`
        : mode === "grounded_demo_analyst"
        ? "Grounded Demo Analyst"
        : "Template Demo Fallback"}
    </Badge>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-10 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="border-destructive/40 bg-destructive/5">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <div>
          <h3 className="text-sm font-semibold">Unable to load module data</h3>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">{message}</p>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry Request
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="max-w-sm text-xs text-muted-foreground">{description}</p>
        {action && <div className="mt-2">{action}</div>}
      </CardContent>
    </Card>
  );
}

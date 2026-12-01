"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, RefreshCw, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton } from "./primitives";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <h2 className="text-[28px] leading-[1.15] font-semibold tracking-tight text-foreground sm:text-[32px]">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

/**
 * Slim contextual disclosure strip — replaces oversized repetitive banners across pages.
 * The primary persistent disclosure lives in the AppShell top bar.
 */
export function SyntheticDataBanner({
  title,
  subtitle,
}: {
  title?: string;
  subtitle?: string;
}) {
  if (!title && !subtitle) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted-foreground shadow-soft">
      <div className="flex items-center gap-2 min-w-0">
        <Info className="h-3.5 w-3.5 shrink-0 text-primary-accent" />
        <span className="truncate sm:whitespace-normal">
          {title && <strong className="font-semibold text-foreground">{title}: </strong>}
          {subtitle}
        </span>
      </div>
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
      {isLive ? <CheckCircle2 className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
      {isLive
        ? `Live AI (${model || "Ollama"})`
        : mode === "grounded_demo_analyst"
        ? "Grounded Demo Analyst"
        : "Template Demo Fallback"}
    </Badge>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 w-full rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-xl" />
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
          <h3 className="text-sm font-semibold text-foreground">Unable to load module data</h3>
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
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="max-w-sm text-xs text-muted-foreground">{description}</p>
        {action && <div className="mt-2">{action}</div>}
      </CardContent>
    </Card>
  );
}

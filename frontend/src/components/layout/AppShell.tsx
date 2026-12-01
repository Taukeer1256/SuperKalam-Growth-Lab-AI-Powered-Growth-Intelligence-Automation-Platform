"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Search,
  Sun,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/providers";
import { CopilotIllustration, GrowthLabLogo } from "@/components/brand/GrowthLabLogo";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { GuidedDemoDrawer } from "@/components/ui/GuidedDemoDrawer";
import { NAV_GROUPS, NAV_ITEMS, NavGroupKey } from "@/components/layout/navConfig";
import { AIStatus, OverviewData, apiFetch } from "@/lib/api";
import { cn, formatINR } from "@/lib/utils";

export { NAV_ITEMS };

const TOP_NAV_LINKS = [
  { label: "Overview", href: "/" },
  { label: "Analytics", href: "/analytics" },
  { label: "Experiments", href: "/experiments" },
  { label: "Reports", href: "/reports" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useAppContext();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [overviewSummary, setOverviewSummary] = useState<OverviewData | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<NavGroupKey, boolean>>({
    WORKSPACE: true,
    "GROWTH TOOLS": true,
    "VOICE INTELLIGENCE": true,
    INTELLIGENCE: true,
    OPERATIONS: true,
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const cached = window.sessionStorage.getItem("growthlab-sidebar-overview");
      if (cached) setOverviewSummary(JSON.parse(cached) as OverviewData);
    } catch {
      // ignore storage failure
    }

    apiFetch<AIStatus>("/api/ai/status")
      .then((res) => {
        if (active) setAiStatus(res);
      })
      .catch(() => {});

    apiFetch<OverviewData>("/api/analytics/overview?period_days=30")
      .then((res) => {
        if (!active) return;
        setOverviewSummary(res);
        try {
          window.sessionStorage.setItem("growthlab-sidebar-overview", JSON.stringify(res));
        } catch {
          // ignore
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const currentNav =
    NAV_ITEMS.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href))) ||
    NAV_ITEMS[0];

  const mrrKpi = overviewSummary?.kpis?.mrr;

  const toggleGroup = (g: NavGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  };

  const SidebarBody = ({ isMobile = false }: { isMobile?: boolean }) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full min-h-0 flex-col bg-sidebar">
        {/* Brand Header */}
        <div className="flex h-13 shrink-0 items-center justify-between px-3.5 pt-2 pb-1">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <GrowthLabLogo className="h-7 w-7 shrink-0 shadow-soft" />
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-[14px] font-semibold tracking-tight text-foreground">
                  GrowthLab
                </div>
                <div className="truncate text-[10.5px] font-medium text-muted-foreground">
                  AI Growth Intelligence
                </div>
              </div>
            )}
          </Link>
          {!isMobile ? (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Top Deep-Indigo Summary Card */}
        {!isCollapsed && (
          <div className="shrink-0 px-3 pt-1 pb-2">
            <Link
              href="/analytics"
              className="group relative block overflow-hidden rounded-2xl bg-[#39358B] p-3 text-white shadow-soft transition-all duration-200 hover:bg-[#302C78]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-5 h-16 w-16 rounded-full bg-white/10"
              />
              <div className="flex items-center justify-between gap-2 text-[10.5px] text-white/75">
                <span className="font-medium">Monthly revenue</span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-medium text-white">
                  Synthetic
                </span>
              </div>
              <div className="mt-1 text-[20px] leading-tight font-semibold tracking-tight tabular-nums">
                {mrrKpi ? formatINR(mrrKpi.value) : "₹—"}
              </div>
              <div className="mt-0.5 text-[10.5px] font-medium text-[#45CDB0] tabular-nums">
                {mrrKpi
                  ? `${mrrKpi.delta_pct >= 0 ? "+" : ""}${mrrKpi.delta_pct.toFixed(1)}% vs prior 30d`
                  : "95-day SQLite model"}
              </div>
            </Link>
          </div>
        )}

        {/* Scrollable Grouped Navigation */}
        <nav
          aria-label="Main navigation"
          className="min-h-0 flex-1 overflow-y-auto px-3 py-1 space-y-2.5"
        >
          {NAV_GROUPS.map((group) => {
            const groupItems = NAV_ITEMS.filter((i) => i.group === group);
            const isOpen = openGroups[group];
            return (
              <div key={group} className="space-y-0.5">
                {!isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    className="flex w-full items-center justify-between px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted hover:text-foreground transition-colors"
                  >
                    <span>{group}</span>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 transition-transform duration-150",
                        !isOpen && "-rotate-90"
                      )}
                    />
                  </button>
                ) : (
                  <div className="mx-1 my-1 border-t border-border" />
                )}

                {(isOpen || isCollapsed) && (
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          title={isCollapsed ? item.label : undefined}
                          className={cn(
                            "group relative flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isCollapsed && "justify-center px-2 py-2",
                            isActive
                              ? "bg-surface text-foreground shadow-soft font-semibold"
                              : "text-muted-foreground hover:bg-surface hover:text-foreground"
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 transition-colors",
                              isActive
                                ? "text-primary-accent"
                                : "text-text-muted group-hover:text-foreground"
                            )}
                          />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Pinned Bottom Deep-Indigo AI Growth Copilot Promo Card + Footer */}
        {!isCollapsed && (
          <div className="shrink-0 space-y-2 border-t border-border px-3 pt-2.5 pb-2.5">
            <div className="relative overflow-hidden rounded-2xl bg-[#39358B] p-3 text-white shadow-soft">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-5 -right-5 h-16 w-16 rounded-full bg-[#FF9276]/25"
              />
              <div className="flex items-center gap-2.5">
                <CopilotIllustration className="h-10 w-10 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold leading-tight text-white">
                    Meet your AI Growth Copilot
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-white/75">
                    Explore funnel drop-offs &amp; cohorts.
                  </p>
                </div>
              </div>
              <Link
                href="/copilot"
                className="mt-2 flex w-full items-center justify-between rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/25"
              >
                <span>Explore insights</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="px-1">
              <div className="text-[10.5px] font-semibold text-foreground">
                Independent proof of work
              </div>
              <div className="text-[10px] text-muted-foreground leading-snug">
                Built for SuperKalam · Not affiliated · Synthetic
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border/80 bg-sidebar transition-all duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-[236px]"
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarBody />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#20233D]/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] border-r border-border bg-sidebar shadow-soft-hover">
            <SidebarBody isMobile />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-7">
            {/* Left: Mobile Trigger + Clean Horizontal Top Navigation */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-border bg-surface p-1.5 text-muted-foreground hover:bg-elevated lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <h1 className="truncate text-sm font-semibold text-foreground md:hidden">
                {currentNav.label}
              </h1>

              <nav aria-label="Primary quick tabs" className="hidden md:flex items-center gap-1">
                {TOP_NAV_LINKS.map((item) => {
                  const active =
                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "relative rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                        active
                          ? "text-foreground font-semibold bg-elevated"
                          : "text-muted-foreground hover:text-foreground hover:bg-elevated/60"
                      )}
                    >
                      {item.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-coral"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Right: Search, Demo Guide, AI Availability, Theme Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Open command palette"
                className="inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-elevated/80 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Search modules...</span>
                <kbd className="hidden xl:inline rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-pastel-coral px-3 text-xs font-medium text-[#D65D41] dark:text-[#FF9276] transition-colors hover:brightness-95"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Founder Demo</span>
                <span className="xl:hidden">Demo</span>
              </button>

              <Link
                href="/settings"
                className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-[11px] font-medium text-muted-foreground hover:bg-elevated hover:text-foreground"
                title={aiStatus?.status_message || "Check AI connection"}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    aiStatus?.active_mode === "ollama_live"
                      ? "bg-[#28B88A]"
                      : "bg-[#F8CD59]"
                  )}
                />
                <span className="hidden xl:inline">
                  {aiStatus?.active_mode === "ollama_live"
                    ? `Ollama (${aiStatus.configured_model})`
                    : "AI: Demo Fallback"}
                </span>
                <span className="xl:hidden">AI</span>
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Slim Single Persistent Synthetic Disclosure Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-sidebar/75 px-4 py-1.5 text-[11px] text-muted-foreground lg:px-7">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-coral" />
              <span className="font-semibold text-foreground">
                <span className="sm:hidden">DEMO MODE</span>
                <span className="hidden sm:inline">DEMO MODE · SYNTHETIC DATA</span>
              </span>
              <span className="hidden md:inline text-muted-foreground">
                — Independent proof of work for SuperKalam · All metrics are synthetic &amp; experiments are Proposed
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="text-[11px] font-medium text-primary-accent hover:underline"
            >
              2-min walkthrough →
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1360px]">{children}</div>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onOpenDemo={() => setDemoOpen(true)}
      />
      <GuidedDemoDrawer open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}

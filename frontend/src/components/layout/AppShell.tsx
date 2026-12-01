"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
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
import { GrowthLabLogo } from "@/components/brand/GrowthLabLogo";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { GuidedDemoDrawer } from "@/components/ui/GuidedDemoDrawer";
import { NAV_GROUPS, NAV_ITEMS, NavGroupKey } from "@/components/layout/navConfig";
import { AIStatus, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

export { NAV_ITEMS };

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useAppContext();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<NavGroupKey, boolean>>({
    WORKSPACE: true,
    "GROWTH TOOLS": true,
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
    apiFetch<AIStatus>("/api/ai/status")
      .then((res) => {
        if (active) setAiStatus(res);
      })
      .catch(() => {
        // Silent fallback when backend is waking
      });
    return () => {
      active = false;
    };
  }, []);

  const currentNav =
    NAV_ITEMS.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href))) ||
    NAV_ITEMS[0];

  const toggleGroup = (g: NavGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  };

  const SidebarBody = ({ isMobile = false }: { isMobile?: boolean }) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full min-h-0 flex-col bg-sidebar">
        {/* Brand Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <GrowthLabLogo className="h-7 w-7 shrink-0" />
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-[14px] font-semibold tracking-tight text-foreground">
                  GrowthLab
                </div>
                <div className="truncate text-[10px] font-medium text-muted-foreground">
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
              className="hidden rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground lg:inline-flex"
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
              className="rounded-md p-1.5 text-muted-foreground hover:bg-elevated"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Main navigation"
          className="min-h-0 flex-1 overflow-y-auto px-2 py-3 space-y-4"
        >
          {NAV_GROUPS.map((group) => {
            const groupItems = NAV_ITEMS.filter((i) => i.group === group);
            const isOpen = openGroups[group];
            return (
              <div key={group} className="space-y-1">
                {!isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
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
                  <div className="mx-2 my-1 border-t border-border/60" />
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
                            "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isCollapsed && "justify-center px-2",
                            isActive
                              ? "bg-primary/12 text-foreground"
                              : "text-muted-foreground hover:bg-elevated/80 hover:text-foreground"
                          )}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary-accent"
                            />
                          )}
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              isActive ? "text-primary-accent" : "text-muted-foreground group-hover:text-foreground"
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

        {/* Compact Footer Disclosure */}
        {!isCollapsed && (
          <div className="shrink-0 border-t border-border px-3 py-2.5">
            <div className="text-[11px] font-medium text-foreground">
              Independent proof of work
            </div>
            <div className="text-[10px] text-muted-foreground leading-snug">
              Built for SuperKalam · Not affiliated · Synthetic data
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
          "hidden shrink-0 border-r border-border bg-sidebar transition-all duration-150 lg:block",
          collapsed ? "w-16" : "w-[232px]"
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
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[256px] border-r border-border bg-sidebar shadow-2xl">
            <SidebarBody isMobile />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-border bg-surface p-1.5 text-muted-foreground hover:bg-elevated lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden text-[11px] font-semibold tracking-wider text-muted-foreground sm:inline">
                  {currentNav.group}
                </span>
                <span className="hidden text-muted-foreground/50 sm:inline">/</span>
                <h1 className="truncate text-sm font-semibold text-foreground">
                  {currentNav.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Open command palette"
                className="hidden h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-xs text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground md:inline-flex"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Quick search...</span>
                <kbd className="ml-2 rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/12 px-2.5 text-xs font-medium text-primary-accent transition-colors hover:bg-primary/20"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Founder Demo</span>
                <span className="sm:hidden">Demo</span>
              </button>

              <Link
                href="/settings"
                className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-medium text-muted-foreground hover:bg-elevated hover:text-foreground"
                title={aiStatus?.status_message || "Check AI connection"}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    aiStatus?.active_mode === "ollama_live"
                      ? "bg-[#34D399]"
                      : "bg-[#FBBF24]"
                  )}
                />
                {aiStatus?.active_mode === "ollama_live"
                  ? `Ollama (${aiStatus.configured_model})`
                  : "AI: Demo Fallback"}
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Single Persistent Demonstration Disclosure Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-sidebar/80 px-4 py-1.5 text-[11px] text-muted-foreground lg:px-6">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]" />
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

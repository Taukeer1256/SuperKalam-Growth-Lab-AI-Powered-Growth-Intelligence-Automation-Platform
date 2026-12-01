"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  BarChart3,
  Bot,
  CalendarCheck2,
  Compass,
  FileText,
  FlaskConical,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Settings,
  Sparkles,
  Split,
  Sun,
  TrendingUp,
  Workflow,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/providers";
import { Badge } from "@/components/ui/primitives";
import { AIStatus, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { label: "Overview", href: "/", icon: LayoutDashboard, group: "Intelligence" },
  { label: "Growth Analytics", href: "/analytics", icon: BarChart3, group: "Intelligence" },
  { label: "Acquisition", href: "/acquisition", icon: TrendingUp, group: "Intelligence" },
  { label: "Retention", href: "/retention", icon: Activity, group: "Intelligence" },
  { label: "Conversion Funnel", href: "/funnel", icon: GitBranch, group: "Intelligence" },
  { label: "AI Content Studio", href: "/content-studio", icon: Sparkles, group: "AI & Product" },
  { label: "UPSC Assessment", href: "/assessment", icon: GraduationCap, group: "AI & Product" },
  { label: "Study Plan Generator", href: "/study-plan", icon: CalendarCheck2, group: "AI & Product" },
  { label: "Growth Experiments", href: "/experiments", icon: FlaskConical, group: "Experimentation" },
  { label: "A/B Testing Lab", href: "/ab-testing", icon: Split, group: "Experimentation" },
  { label: "Growth Copilot", href: "/copilot", icon: Bot, group: "Experimentation" },
  { label: "Competitor Intelligence", href: "/competitors", icon: Radar, group: "Strategy & Ops" },
  { label: "Growth Strategy", href: "/strategy", icon: Compass, group: "Strategy & Ops" },
  { label: "Automations", href: "/automations", icon: Workflow, group: "Strategy & Ops" },
  { label: "Reports", href: "/reports", icon: FileText, group: "Strategy & Ops" },
  { label: "Settings", href: "/settings", icon: Settings, group: "Strategy & Ops" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useAppContext();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    apiFetch<AIStatus>("/api/ai/status")
      .then((res) => {
        if (active) setAiStatus(res);
      })
      .catch(() => {
        // Silent fallback badge when backend is starting
      });
    return () => {
      active = false;
    };
  }, []);

  const currentNav =
    NAV_ITEMS.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href))) ||
    NAV_ITEMS[0];

  const SidebarBody = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b px-3.5">
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Award className="h-4 w-4" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">Growth Lab</div>
              <div className="truncate text-[10px] text-muted-foreground">
                UPSC Proof-of-Work
              </div>
            </div>
          )}
        </Link>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav
        aria-label="Main navigation"
        className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-primary/12 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {(!collapsed || isMobile) && (
        <div className="border-t p-3">
          <div className="rounded-lg border bg-muted/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
            <div className="font-semibold text-foreground">Independent Demo Project</div>
            Not affiliated with SuperKalam. Synthetic data &amp; proposed experiments only.
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r bg-card/60 backdrop-blur transition-all duration-200 lg:block",
          collapsed ? "w-16" : "w-64"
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
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r bg-card shadow-xl">
            <SidebarBody isMobile />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold sm:text-base">
                  {currentNav.label}
                </h1>
                <Badge variant="warning" className="inline-flex">
                  <span className="sm:hidden">DEMO MODE</span>
                  <span className="hidden sm:inline">DEMO MODE · SYNTHETIC DATA</span>
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="hidden sm:inline-flex"
              title={aiStatus?.status_message || "Check AI connection"}
            >
              <Badge variant={aiStatus?.active_mode === "ollama_live" ? "success" : "secondary"}>
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    aiStatus?.active_mode === "ollama_live" ? "bg-emerald-500" : "bg-amber-500"
                  )}
                />
                {aiStatus?.active_mode === "ollama_live"
                  ? `Ollama: ${aiStatus.configured_model}`
                  : "AI: Demo Fallback"}
              </Badge>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

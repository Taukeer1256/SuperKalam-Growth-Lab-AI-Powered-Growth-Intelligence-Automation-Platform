import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Providers } from "@/components/providers";
import { AppShell, NAV_ITEMS } from "@/components/layout/AppShell";
import { NAV_GROUPS } from "@/components/layout/navConfig";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { GuidedDemoDrawer } from "@/components/ui/GuidedDemoDrawer";
import { ConfidenceIntervalChart } from "@/components/charts/AnalyticsCharts";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { formatINR, formatPct } from "@/lib/utils";

describe("Frontend Core UI & Light Fintech Redesign Components", () => {
  beforeEach(() => {
    document.documentElement.classList.remove("dark");
    window.localStorage.removeItem("growthlab-theme");
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        active_mode: "rule_based_demo_fallback",
        configured_model: "qwen2.5:3b",
        status_message: "Demo mode",
      }),
    }) as unknown as typeof fetch;
  });

  it("exposes all 16 required sidebar navigation routes across 4 semantic groups", () => {
    expect(NAV_GROUPS).toEqual(["WORKSPACE", "GROWTH TOOLS", "INTELLIGENCE", "OPERATIONS"]);
    expect(NAV_ITEMS).toHaveLength(16);
    const labels = NAV_ITEMS.map((i) => i.label);
    expect(labels).toContain("Overview");
    expect(labels).toContain("Growth Analytics");
    expect(labels).toContain("Acquisition");
    expect(labels).toContain("Retention");
    expect(labels).toContain("Conversion Funnel");
    expect(labels).toContain("AI Content Studio");
    expect(labels).toContain("UPSC Assessment");
    expect(labels).toContain("Study Plan Generator");
    expect(labels).toContain("Growth Experiments");
    expect(labels).toContain("A/B Testing Lab");
    expect(labels).toContain("Growth Copilot");
    expect(labels).toContain("Competitor Intelligence");
    expect(labels).toContain("Growth Strategy");
    expect(labels).toContain("Automations");
    expect(labels).toContain("Reports");
    expect(labels).toContain("Settings");
  });

  it("renders GrowthLab AppShell with grouped sidebar, demo indicator, theme toggle, and Ctrl+K command palette", () => {
    render(
      <Providers>
        <AppShell>
          <div>Dashboard Child</div>
        </AppShell>
      </Providers>
    );

    expect(screen.getAllByText("GrowthLab").length).toBeGreaterThan(0);
    expect(screen.getByText("Monthly revenue")).toBeInTheDocument();
    expect(screen.getByText("Meet your AI Growth Copilot")).toBeInTheDocument();
    expect(screen.getByText("DEMO MODE · SYNTHETIC DATA")).toBeInTheDocument();
    expect(screen.getByText("Dashboard Child")).toBeInTheDocument();
    expect(screen.getAllByText("WORKSPACE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("GROWTH TOOLS").length).toBeGreaterThan(0);

    // Ctrl+K opens Command Palette
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();

    // Light is default; clicking toggles adapted dark mode
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    const themeBtn = screen.getByLabelText(/Switch to dark mode/i);
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("filters CommandPalette entries and renders GuidedDemoDrawer tour steps", () => {
    const onClose = vi.fn();
    const onOpenDemo = vi.fn();
    render(
      <Providers>
        <CommandPalette open={true} onClose={onClose} onOpenDemo={onOpenDemo} />
      </Providers>
    );

    const search = screen.getByPlaceholderText(/Jump to module/i);
    fireEvent.change(search, { target: { value: "Funnel" } });
    expect(screen.getByText("Conversion Funnel")).toBeInTheDocument();
    expect(screen.queryByText("UPSC Assessment")).not.toBeInTheDocument();

    render(
      <Providers>
        <GuidedDemoDrawer open={true} onClose={onClose} />
      </Providers>
    );
    expect(screen.getByText("GrowthLab — Guided Founder Demo")).toBeInTheDocument();
    expect(screen.getByText(/Growth Overview & Top Opportunity/i)).toBeInTheDocument();
  });

  it("renders ConfidenceIntervalChart with 0.00pp line and crossing-zero guidance", () => {
    const { rerender } = render(
      <ConfidenceIntervalChart
        ciLow={-1.2}
        ciHigh={2.4}
        pointEstimate={0.6}
        confidenceLevel={95}
      />
    );
    expect(screen.getByText("0.00pp (No Effect)")).toBeInTheDocument();
    expect(screen.getByText(/interval crosses 0.00pp/i)).toBeInTheDocument();

    rerender(
      <ConfidenceIntervalChart
        ciLow={1.1}
        ciHigh={4.2}
        pointEstimate={2.65}
        confidenceLevel={95}
      />
    );
    expect(screen.getByText(/entire confidence interval lies away from 0.00pp/i)).toBeInTheDocument();
  });

  it("renders sanitized Markdown tables and blocks cleanly", () => {
    render(
      <MarkdownViewer
        content={"## Heading\n\n- Bullet **one**\n\n| Col | Val |\n| --- | --- |\n| A | 10 |\n"}
      />
    );
    expect(screen.getByText("Heading")).toBeInTheDocument();
    expect(screen.getByText("one")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("formats INR and percentages deterministically", () => {
    expect(formatINR(12500)).toContain("12,500");
    expect(formatPct(6.5432, 2)).toBe("6.54%");
  });
});

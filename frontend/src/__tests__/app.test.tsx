import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Providers } from "@/components/providers";
import { AppShell, NAV_ITEMS } from "@/components/layout/AppShell";
import { MarkdownViewer } from "@/components/ui/MarkdownViewer";
import { formatINR, formatPct } from "@/lib/utils";

describe("Frontend Core UI & Helpers", () => {
  beforeEach(() => {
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

  it("exposes all 16 required sidebar navigation routes", () => {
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

  it("renders AppShell with visible demo indicator and theme toggle", () => {
    render(
      <Providers>
        <AppShell>
          <div>Dashboard Child</div>
        </AppShell>
      </Providers>
    );
    expect(screen.getByText("DEMO MODE · SYNTHETIC DATA")).toBeInTheDocument();
    expect(screen.getByText("Dashboard Child")).toBeInTheDocument();

    const themeBtn = screen.getByLabelText(/Switch to light mode/i);
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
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

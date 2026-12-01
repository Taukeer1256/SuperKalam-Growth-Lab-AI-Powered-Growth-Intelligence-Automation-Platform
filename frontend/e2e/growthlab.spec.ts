import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

const AFTER_SCREENSHOTS_DIR = path.resolve(__dirname, "../../screenshots/after");

test.describe("GrowthLab Redesigned UI End-to-End Verification", () => {
  test("Walkthrough across all 16 modules, responsive viewports, themes, drawers & after screenshots", async ({
    page,
  }, testInfo) => {
    fs.mkdirSync(AFTER_SCREENSHOTS_DIR, { recursive: true });
    const isMobile = testInfo.project.name.includes("mobile");

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(String(err));
    });

    // 1. Overview (Light Fintech Default + Adapted Dark + Scale Switchers + Expandable Secondary KPIs)
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Growth overview", level: 2 })).toBeVisible();
    await expect(page.getByText("Growth performance")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Total visitors").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("D7 retention").first()).toBeVisible();
    await expect(
      page.getByText(isMobile ? "DEMO MODE" : "DEMO MODE · SYNTHETIC DATA", { exact: true })
    ).toBeVisible();

    if (isMobile) {
      await page.screenshot({
        path: path.join(AFTER_SCREENSHOTS_DIR, "08-overview-mobile.png"),
        fullPage: false,
      });

      // Mobile zero-overflow & navigation drawer check
      const overflow390 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow390).toBe(false);

      await page.getByLabel("Open navigation menu").click();
      await expect(page.getByRole("link", { name: "UPSC Assessment" })).toBeVisible();
      await page.getByRole("link", { name: "UPSC Assessment" }).click();
      await expect(
        page.getByText("Benchmark Your UPSC Prelims Readiness in 5 Minutes")
      ).toBeVisible();

      await page.goto("/voice-studio");
      await expect(page.getByRole("heading", { name: "Sarvam Voice AI Studio", level: 2 })).toBeVisible();
      const overflowVoiceMobile = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflowVoiceMobile).toBe(false);

      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
      return;
    }

    // Verify sidebar fintech summary card & Copilot promo card
    await expect(page.getByText("Monthly revenue").first()).toBeVisible();
    await expect(page.getByText(/₹4,64,465/).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Meet your AI Growth Copilot")).toBeVisible();

    // Desktop Overview screenshot in Default Light Fintech theme
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "01-overview-desktop.png"),
      fullPage: true,
    });

    // Toggle metric scale buttons & expand all 16 secondary metrics
    const scaleGroup = page.getByRole("group", { name: "Trend chart metric scale" });
    await scaleGroup.getByRole("button", { name: "Dual Scale", exact: true }).click();
    await scaleGroup.getByRole("button", { name: "Visitors", exact: true }).click();
    await scaleGroup.getByRole("button", { name: "Signups & Activated", exact: true }).click();

    await page.getByRole("button", { name: /View all metrics/i }).click();
    await expect(page.getByText("Avg Daily Active Users")).toBeVisible();
    await page.getByRole("button", { name: /Hide secondary metrics/i }).click();

    // Test Command Palette (Ctrl+K)
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Command palette" })).toBeHidden();

    // Test Guided Founder Demo drawer
    await page.getByRole("button", { name: /Demo/i }).first().click();
    await expect(page.getByText("GrowthLab — Guided Founder Demo")).toBeVisible();
    await page.getByRole("button", { name: "Close drawer" }).click();

    // Adapted Dark Theme toggle screenshot & restore Light Default mode
    await page.getByLabel("Switch to dark mode").click();
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "01b-overview-dark.png"),
      fullPage: false,
    });
    await page.getByLabel("Switch to light mode").click();

    // Multi-viewport responsive check across 375, 390, 768, 1024, 1440, 1920px on Overview
    for (const width of [375, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow, `Horizontal overflow detected at width ${width}px`).toBe(false);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Switch Overview coral pill timeframe filter 7D -> All -> 30D
    const tfGroup = page.getByRole("group", { name: "Growth performance timeframe" });
    await tfGroup.getByRole("button", { name: "7D", exact: true }).click();
    await expect(page.getByText("Total visitors").first()).toBeVisible({ timeout: 10000 });
    await tfGroup.getByRole("button", { name: "All", exact: true }).click();
    await expect(page.getByText("Total visitors").first()).toBeVisible({ timeout: 10000 });
    await tfGroup.getByRole("button", { name: "30D", exact: true }).click();
    await expect(page.getByText("Total visitors").first()).toBeVisible({ timeout: 10000 });

    // 2. Growth Analytics & Unit Economics
    await page.goto("/analytics");
    await expect(
      page.getByRole("heading", { name: "Growth analytics & unit economics", level: 2 })
    ).toBeVisible();
    await expect(page.getByText("Active Synthetic MRR")).toBeVisible({ timeout: 10000 });

    // 3. Acquisition & UTM Lab
    await page.goto("/acquisition");
    await expect(page.getByRole("heading", { name: "Acquisition & UTM lab", level: 2 })).toBeVisible();
    await expect(page.getByText("Organic Search").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Generated Campaign URL")).toBeVisible();

    // 4. Retention & Cohorts
    await page.goto("/retention");
    await expect(page.getByText("Weekly cohort retention heatmap")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("≥70%")).toBeVisible();
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "02-retention-cohorts.png"),
      fullPage: true,
    });

    // 5. Conversion Funnel & Denominator Transparency + Simulator
    await page.goto("/funnel");
    await expect(
      page.getByRole("heading", { name: "Conversion funnel & simulator", level: 2 })
    ).toBeVisible();
    await expect(page.getByText("Funnel Denominator Transparency Check")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText("Denominator: Referrals / Activated Users")).toBeVisible();
    await expect(page.getByText("PROJECTION — SYNTHETIC SIMULATION, NOT ACTUAL RESULTS")).toBeVisible({
      timeout: 10000,
    });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "02b-conversion-funnel.png"),
      fullPage: true,
    });

    // 6. AI Content Studio (3-Column Workspace)
    await page.goto("/content-studio");
    await expect(page.getByRole("heading", { name: "AI content studio", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: "Generate Draft", exact: true }).click();
    await expect(page.getByText("Editorial Verification Required:")).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "03-content-studio.png"),
      fullPage: true,
    });

    // 7. UPSC Assessment -> Study Plan handoff
    await page.goto("/assessment");
    await expect(page.getByText("Benchmark Your UPSC Prelims Readiness in 5 Minutes")).toBeVisible();
    await page.getByRole("button", { name: "Start Free Readiness Assessment", exact: true }).click();
    await expect(page.getByText("Question 1 / 14")).toBeVisible({ timeout: 10000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "04-upsc-assessment-quiz.png"),
      fullPage: false,
    });

    for (let i = 0; i < 14; i++) {
      const firstOption = page.locator("button:has(span:text-is('A'))").first();
      await firstOption.click();
      if (i < 13) {
        await page.getByRole("button", { name: /Next/i }).click();
      } else {
        await page.getByRole("button", { name: /Submit Assessment/i }).click();
      }
    }
    await expect(page.getByText(/Readiness Score:/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("link", { name: /Generate 7-Day Study Plan/i }).click();
    await expect(page.getByRole("heading", { name: "Study plan generator", level: 2 })).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("button", { name: /Generate 7-Day Plan/i }).click();
    await expect(page.getByText("Weekly objectives")).toBeVisible({ timeout: 10000 });

    // 8. Growth Experiments (Drawer + Kanban + Table + Seeded Voice Experiments)
    await page.goto("/experiments");
    await expect(page.getByText("Free UPSC readiness assessment").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Hindi voice-assisted onboarding").first()).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Free UPSC readiness assessment/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close drawer", exact: true }).click();
    await page.getByRole("button", { name: "Kanban", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Proposed", exact: true })).toBeVisible();
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "05-experiments-kanban.png"),
      fullPage: true,
    });

    // 9. A/B Testing Lab
    await page.goto("/ab-testing");
    await expect(page.getByRole("heading", { name: "A/B testing lab", level: 2 })).toBeVisible();
    await expect(page.getByText("Statistically Significant Result")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("0.00pp (No Effect)")).toBeVisible();
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "06-ab-testing-lab.png"),
      fullPage: true,
    });

    // 10. Growth Copilot
    await page.goto("/copilot");
    await expect(page.getByRole("heading", { name: "AI growth copilot", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: "Which acquisition channel performs best?", exact: true }).click();
    await expect(page.getByRole("button", { name: "Ask", exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/Channel Performance Summary/i).first()).toBeVisible({ timeout: 30000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "07-growth-copilot.png"),
      fullPage: true,
    });

    // 11-16: Competitors, Strategy, Automations, Reports, Settings
    await page.goto("/competitors");
    await expect(page.getByRole("heading", { name: "Competitor intelligence", level: 2 })).toBeVisible();
    await expect(page.getByText("Vision IAS").first()).toBeVisible({ timeout: 10000 });

    await page.goto("/strategy");
    await expect(page.getByRole("heading", { name: "Growth strategy & teardown", level: 2 })).toBeVisible();
    await expect(page.getByText("1. Strategic Thesis: Diagnostic Value Before Signup")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText("Signup friction reduction").first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "09-strategy-editorial.png"),
      fullPage: true,
    });

    await page.goto("/automations");
    await expect(page.getByRole("heading", { name: "Growth automations", level: 2 })).toBeVisible();
    await expect(page.getByText("Content Generation Pipeline")).toBeVisible({ timeout: 10000 });

    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Growth reports & exports", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: "Generate Report", exact: true }).click();
    await expect(page.getByText("1. Executive KPI Summary")).toBeVisible({ timeout: 15000 });

    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Workspace settings", level: 2 })).toBeVisible();
    await expect(page.getByText("Active AI mode")).toBeVisible({ timeout: 10000 });

    // 17-22: Sarvam Voice Intelligence Modules (Voice Studio, Mentor, Translator, Feedback, Campaigns, Voice Analytics)
    await page.goto("/voice-studio");
    await expect(page.getByRole("heading", { name: "Sarvam Voice AI Studio", level: 2 })).toBeVisible();
    await expect(page.getByText("Supported Indian Language Capability Matrix")).toBeVisible();
    await expect(page.getByRole("cell", { name: /Maithili/ })).toBeVisible();
    await page.getByRole("button", { name: /Generate Audio/i }).click();
    await expect(page.getByRole("button", { name: /Play/i }).first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "10-voice-studio.png"),
      fullPage: true,
    });

    await page.goto("/voice-mentor");
    await expect(page.getByRole("heading", { name: "Multilingual AI Voice Mentor", level: 2 })).toBeVisible();
    await expect(page.getByText(/Not an official SuperKalam mentor/i)).toBeVisible();
    await page.getByRole("button", { name: /GrowthLab · Activation/i }).click();
    await page.getByRole("button", { name: /Ask Mentor/i }).click();
    await expect(page.getByText(/Mentor Reply Audio/i).first()).toBeVisible({ timeout: 45000 });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "11-voice-mentor.png"),
      fullPage: false,
    });

    await page.goto("/voice-translator");
    await expect(page.getByRole("heading", { name: "Multilingual Voice Translator", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: /Translate with Sarvam AI/i }).click();
    await expect(page.getByText(/sarvam-translate|pass-through|mayura/i).first()).toBeVisible({ timeout: 15000 });

    await page.goto("/voice-feedback");
    await expect(page.getByRole("heading", { name: "Opt-In Multilingual Voice Feedback", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: /Hinglish Onboarding Friction/i }).click();
    await page.getByRole("checkbox").last().check();
    await page.getByRole("button", { name: /Submit Consent-Verified Feedback/i }).click();
    await expect(page.getByText(/AI Theme Estimate:/i).first()).toBeVisible({ timeout: 15000 });

    await page.goto("/campaigns");
    await expect(page.getByRole("heading", { name: "Regional Growth Campaigns (Proposed)", level: 2 })).toBeVisible();
    await page.getByRole("button", { name: /Create Proposed Campaign Draft/i }).click();
    await expect(page.getByText("Proposed").first()).toBeVisible({ timeout: 15000 });

    await page.goto("/voice-analytics");
    await expect(page.getByRole("heading", { name: "Voice Intelligence Analytics", level: 2 })).toBeVisible();
    await expect(page.getByText(/REAL OBSERVED INTERACTION TELEMETRY/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Recent Voice API Operations Log")).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOTS_DIR, "12-voice-analytics.png"),
      fullPage: true,
    });

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
  });
});

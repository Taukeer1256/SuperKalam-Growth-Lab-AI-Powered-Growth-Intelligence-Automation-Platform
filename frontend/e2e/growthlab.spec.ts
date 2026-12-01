import { expect, test } from "@playwright/test";
import path from "path";

const SCREENSHOTS_DIR = path.resolve(__dirname, "../../screenshots");

test.describe("SuperKalam Growth Lab End-to-End Verification", () => {
  test("Desktop complete walkthrough across all core modules & screenshot capture", async ({
    page,
  }, testInfo) => {
    const isMobile = testInfo.project.name.includes("mobile");

    // 1. Executive Growth Overview
    await page.goto("/");
    await expect(page.getByText("Executive Growth Overview")).toBeVisible();
    await expect(page.getByText("Total Visitors")).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByText(isMobile ? "DEMO MODE" : "DEMO MODE · SYNTHETIC DATA", { exact: true })
    ).toBeVisible();

    if (!isMobile) {
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, "01-overview-desktop.png"),
        fullPage: true,
      });
    } else {
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, "08-overview-mobile.png"),
        fullPage: false,
      });
    }

    // Switch filter to Last 7d and back
    await page.getByRole("button", { name: "Last 7d" }).click();
    await expect(page.getByText("Total Visitors")).toBeVisible({ timeout: 10000 });

    if (isMobile) {
      // Test mobile navigation drawer
      await page.getByLabel("Open navigation menu").click();
      await expect(page.getByRole("link", { name: "UPSC Assessment" })).toBeVisible();
      await page.getByRole("link", { name: "UPSC Assessment" }).click();
      await expect(page.getByText("Benchmark Your UPSC Prelims Readiness in 5 Minutes")).toBeVisible();
      return;
    }

    // 2. Growth Analytics & Unit Economics
    await page.goto("/analytics");
    await expect(page.getByText("Growth Analytics & Unit Economics")).toBeVisible();
    await expect(page.getByText("Active Synthetic MRR")).toBeVisible({ timeout: 10000 });

    // 3. Acquisition & UTM Builder
    await page.goto("/acquisition");
    await expect(page.getByText("Acquisition Analytics & UTM Lab")).toBeVisible();
    await expect(page.getByText("Organic Search").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Generated Campaign URL")).toBeVisible();

    // 4. Retention & Cohorts
    await page.goto("/retention");
    await expect(page.getByText("Weekly Cohort Retention Heatmap")).toBeVisible({ timeout: 10000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "02-retention-cohorts.png"),
      fullPage: true,
    });

    // 5. AARRR Funnel & Simulator
    await page.goto("/funnel");
    await expect(page.getByText("AARRR Conversion Funnel")).toBeVisible();
    await expect(page.getByText("PROJECTION — SYNTHETIC SIMULATION, NOT ACTUAL RESULTS")).toBeVisible({
      timeout: 10000,
    });

    // 6. AI Content Studio
    await page.goto("/content-studio");
    await expect(page.getByRole("heading", { name: "AI Content Studio" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Generate Draft" }).click();
    await expect(page.getByText("Editorial Verification Required:")).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "03-content-studio.png"),
      fullPage: true,
    });

    // 7. UPSC Readiness Assessment E2E -> Study Plan handoff
    await page.goto("/assessment");
    await expect(page.getByText("Benchmark Your UPSC Prelims Readiness in 5 Minutes")).toBeVisible();
    await page.getByRole("button", { name: "Start Free Readiness Assessment" }).click();
    await expect(page.getByText("Question 1 / 14")).toBeVisible({ timeout: 10000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "04-upsc-assessment-quiz.png"),
      fullPage: false,
    });

    // Answer all 14 questions cleanly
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
    await expect(page.getByRole("heading", { name: "AI Study Plan Generator" }).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Generate 7-Day Plan/i }).click();
    await expect(page.getByText("Weekly Objectives")).toBeVisible({ timeout: 10000 });

    // 8. Growth Experiments (ICE + Kanban + Table)
    await page.goto("/experiments");
    await expect(page.getByText("Free UPSC readiness assessment")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Kanban" }).click();
    await expect(page.getByRole("heading", { name: "Proposed" })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "05-experiments-kanban.png"),
      fullPage: true,
    });

    // 9. A/B Testing Lab
    await page.goto("/ab-testing");
    await expect(page.getByText("Statistically Significant Result")).toBeVisible({ timeout: 10000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "06-ab-testing-lab.png"),
      fullPage: true,
    });

    // 10. Growth Copilot
    await page.goto("/copilot");
    await page.getByRole("button", { name: "Which acquisition channel performs best?" }).click();
    await expect(page.getByText(/Channel Performance Summary/i)).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, "07-growth-copilot.png"),
      fullPage: true,
    });

    // 11-16: Competitor Intelligence, Strategy, Automations, Reports, Settings
    await page.goto("/competitors");
    await expect(page.getByText("Competitor Intelligence Matrix")).toBeVisible();
    await expect(page.getByText("Vision IAS").first()).toBeVisible({ timeout: 10000 });

    await page.goto("/strategy");
    await expect(page.getByText("SuperKalam Growth Teardown & Strategy")).toBeVisible();
    await expect(page.getByText("1. Executive Summary")).toBeVisible({ timeout: 10000 });

    await page.goto("/automations");
    await expect(page.getByText("n8n Growth Automations")).toBeVisible();
    await expect(page.getByText("Content Generation Pipeline")).toBeVisible({ timeout: 10000 });

    await page.goto("/reports");
    await expect(page.getByText("Growth Reports & Exports")).toBeVisible();
    await page.getByRole("button", { name: "Generate Report" }).click();
    await expect(page.getByText("1. Executive KPI Summary")).toBeVisible({ timeout: 15000 });

    await page.goto("/settings");
    await expect(page.getByText("Local Ollama AI Connection")).toBeVisible();
    await expect(page.getByText("Active AI Mode")).toBeVisible({ timeout: 10000 });
  });
});

import { test, expect } from "@playwright/test";

test.describe("Manufacturing KPI Dashboard on Reports", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "manager-session-kpi");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-mgr",
          name: "Operations Manager",
          email: "manager@mfg.com",
          role: "Manager",
        })
      );
    });

    await page.route("http://localhost:3001/api/dashboard/summary", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        }),
      });
    });
  });

  test("renders dynamic KPI gauges, targets, statuses, and distinct defect counts", async ({ page }) => {
    await page.route("http://localhost:3001/api/reports/summary*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          period: {
            range: "custom",
            start_date: "2026-12-06",
            end_date: "2026-12-06",
          },
          inventory: {
            total_materials: 12,
            low_stock_count: 1,
            out_of_stock_count: 0,
          },
          procurement: {
            total_pos: 4,
            total_spend_commitment: 15000,
            pending_prs: 1,
          },
          production: {
            total_orders: 6,
            completed_orders: 4,
            active_orders: 2,
            total_planned_quantity: 1400,
            total_actual_quantity: 976,
            yield_rate_percent: 69.71,
          },
          quality: {
            total_inspections: 4,
            total_inspected_quantity: 430,
            total_passed_quantity: 426,
            total_failed_quantity: 4,
            total_defects_recorded: 11,
            defect_rate_percent: 0.93,
            first_pass_yield_percent: 99.07,
          },
        }),
      });
    });

    await page.goto("/reports");

    await expect(page.getByTestId("kpi-reporting-period-label")).toHaveText("Daily Production Performance");
    await expect(page.getByTestId("kpi-reporting-period-window")).toHaveText("2026-12-06");

    const prodCard = page.getByTestId("kpi-card-production-yield");
    await expect(prodCard.getByTestId("gauge-value")).toHaveText("69.7%");
    await expect(prodCard.getByText("Below Target")).toBeVisible();
    await expect(prodCard.getByText("976 actual / 1,400 planned units")).toBeVisible();
    await expect(prodCard.getByText("Target ≥ 95%")).toBeVisible();
    await expect(prodCard.getByTestId("gauge-target-marker")).toBeVisible();
    await expect(prodCard.getByTestId("gauge-progress-arc")).toHaveAttribute("stroke", "#dc2626");

    const fpyCard = page.getByTestId("kpi-card-quality-fpy");
    await expect(fpyCard.getByTestId("gauge-value")).toHaveText("99.1%");
    await expect(fpyCard.getByText("Above Target")).toBeVisible();
    await expect(
      fpyCard.getByText("11 defects recorded across 430 inspected units (4 failed units)")
    ).toBeVisible();
    await expect(fpyCard.getByText("Target ≥ 98%")).toBeVisible();
    await expect(fpyCard.getByTestId("gauge-target-marker")).toBeVisible();
    await expect(fpyCard.getByTestId("gauge-progress-arc")).toHaveAttribute("stroke", "#059669");
  });

  test("shows warning amber color for FPY between 95% and 98% and remains responsive on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.route("http://localhost:3001/api/reports/summary*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          period: {
            range: "30d",
            start_date: "2026-11-06",
            end_date: "2026-12-06",
          },
          inventory: { total_materials: 5, low_stock_count: 0, out_of_stock_count: 0 },
          procurement: { total_pos: 2, total_spend_commitment: 4000, pending_prs: 0 },
          production: {
            total_orders: 3,
            completed_orders: 3,
            active_orders: 0,
            total_planned_quantity: 1000,
            total_actual_quantity: 950,
            yield_rate_percent: 95,
          },
          quality: {
            total_inspections: 2,
            total_inspected_quantity: 200,
            total_passed_quantity: 193,
            total_failed_quantity: 7,
            total_defects_recorded: 7,
            defect_rate_percent: 3.5,
            first_pass_yield_percent: 96.5,
          },
        }),
      });
    });

    await page.goto("/reports");

    const prodCard = page.getByTestId("kpi-card-production-yield");
    await expect(prodCard.getByTestId("gauge-value")).toHaveText("95%");
    await expect(prodCard.getByText("On Target")).toBeVisible();
    await expect(prodCard.getByTestId("gauge-progress-arc")).toHaveAttribute("stroke", "#059669");

    const fpyCard = page.getByTestId("kpi-card-quality-fpy");
    await expect(fpyCard.getByTestId("gauge-value")).toHaveText("96.5%");
    await expect(fpyCard.getByText("Below Target")).toBeVisible();
    await expect(fpyCard.getByTestId("gauge-progress-arc")).toHaveAttribute("stroke", "#d97706");

    // Verify no horizontal overflow on mobile viewport
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });
});

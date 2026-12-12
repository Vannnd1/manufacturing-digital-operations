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

  test("renders domain charts across Inventory, Procurement, Production, and Quality report tabs", async ({ page }) => {
    await page.route("http://localhost:3001/api/reports/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/reports/summary") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            period: { range: "30d" },
            inventory: { total_materials: 10, low_stock_count: 2, out_of_stock_count: 1 },
            procurement: { total_pos: 3, total_spend_commitment: 12000, pending_prs: 1 },
            production: { total_orders: 4, completed_orders: 2, active_orders: 1, total_planned_quantity: 100, total_actual_quantity: 95, yield_rate_percent: 95 },
            quality: { total_inspections: 2, total_inspected_quantity: 95, total_passed_quantity: 92, total_failed_quantity: 3, total_defects_recorded: 3, defect_rate_percent: 3.16, first_pass_yield_percent: 96.84 },
          }),
        });
      }
      if (url.pathname === "/api/reports/inventory-movements") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            summary: { total_materials: 2, low_stock_count: 1, out_of_stock_count: 0, total_receipts_qty: 100, total_consumptions_qty: 40 },
            stock_levels: [
              { id: "m1", sku: "MAT-1", name: "Copper Coil", unit: "kg", available_stock: 15, reserved_stock: 5, total_stock: 20, min_stock_threshold: 30, status: "LOW_STOCK" },
            ],
          }),
        });
      }
      if (url.pathname === "/api/reports/procurement-spend") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            summary: { total_pos: 2, total_procurement_spend: 5500, pending_prs: 1, total_goods_receipts: 1, total_prs: 3 },
            supplier_spend: [{ supplier_name: "PT Metal", po_count: 2, total_spend: 5500 }],
            pr_status_breakdown: { Pending: 1, Approved: 1, Fulfilled: 1 },
          }),
        });
      }
      if (url.pathname === "/api/reports/production-yield") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            summary: { total_orders: 1, yield_rate_percent: 95, total_planned_quantity: 100, total_actual_quantity: 95 },
            orders: [{ prodo_id: "wo-1", product_sku: "PROD-AC", product_name: "AC Unit", product_unit: "unit", planned_quantity: 100, actual_quantity_produced: 95, status: "Completed" }],
          }),
        });
      }
      if (url.pathname === "/api/reports/quality-defects") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            summary: { total_inspections: 1, defect_rate_percent: 3.16, total_passed_quantity: 92, total_failed_quantity: 3 },
            defect_breakdown: [{ reason: "Surface Scratch", quantity: 3, share_percent: 100 }],
            inspections: [],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    await page.goto("/reports");
    await expect(page.getByRole("img", { name: "Executive production order breakdown" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Inventory stock health distribution" })).toBeVisible();

    await page.getByRole("button", { name: "Inventory Movements" }).click();
    await expect(page.getByRole("img", { name: "Lowest safety margin materials compared to threshold" })).toBeVisible();

    await page.getByRole("button", { name: "Procurement & Spend" }).click();
    await expect(page.getByRole("img", { name: "Supplier spend bar chart" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Purchase request status distribution" })).toBeVisible();

    await page.getByRole("button", { name: "Production Yield" }).click();
    await expect(page.getByRole("img", { name: "Planned versus actual production output" })).toBeVisible();

    await page.getByRole("button", { name: "Quality & Defects" }).click();
    await expect(page.getByRole("img", { name: "Defect root cause pareto chart" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Inspection pass versus fail breakdown" })).toBeVisible();
  });
});

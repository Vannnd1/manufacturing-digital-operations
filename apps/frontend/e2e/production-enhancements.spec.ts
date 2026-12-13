import { test, expect, type Page } from "@playwright/test";

async function setupSession(page: Page, role: "Production" | "QC") {
  await page.addInitScript((userRole) => {
    sessionStorage.setItem("token", `${userRole.toLowerCase()}-token`);
    sessionStorage.setItem(
      "user",
      JSON.stringify({
        id: `usr-${userRole.toLowerCase()}`,
        name: `${userRole} Lead`,
        email: `${userRole.toLowerCase()}@mfg.com`,
        role: userRole,
      })
    );
  }, role);
}

test.describe("Master BOM, Partial Shift Output, and QC Disposition", () => {
  test("Master BOM auto-scales work orders and Partial Shift output moves order to In Progress", async ({ page }) => {
    await setupSession(page, "Production");

    const ordersState: any[] = [
      {
        id: "mo-305",
        product_id: "prod-1",
        product_sku: "PROD-AC-S10",
        product_name: "AC Split Standard 1PK",
        planned_quantity: 100,
        actual_quantity: null,
        status: "Ready",
        order_type: "Standard",
      },
    ];

    await page.route("http://localhost:3001/api/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {}, po_status_counts: {} },
          production: { order_status_counts: { Ready: 1 } },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path === "/api/products" && method === "GET") {
        return json([{ id: "prod-1", sku: "PROD-AC-S10", name: "AC Split Standard 1PK", unit: "unit" }]);
      }
      if (path === "/api/products/prod-1/bom" && method === "GET") {
        return json([
          {
            id: "bom-1",
            product_id: "prod-1",
            material_id: "mat-1",
            material_sku: "MAT-COP-001",
            material_name: "Copper Tube",
            unit: "m",
            quantity_per_unit: 7,
            is_active: true,
          },
        ]);
      }
      if (path === "/api/materials" && method === "GET") {
        return json([{ id: "mat-1", sku: "MAT-COP-001", name: "Copper Tube", unit: "m" }]);
      }
      if (path === "/api/production" && method === "GET") {
        return json(ordersState);
      }
      if (path === "/api/production" && method === "POST") {
        const body = req.postDataJSON();
        const created = {
          id: "mo-306",
          product_id: body.product_id,
          product_sku: "PROD-AC-S10",
          product_name: "AC Split Standard 1PK",
          planned_quantity: body.planned_quantity,
          actual_quantity: null,
          status: "Planned",
          order_type: "Standard",
        };
        ordersState.unshift(created);
        return json(created, 201);
      }
      if (path === "/api/production/mo-305/record" && method === "POST") {
        const body = req.postDataJSON();
        const target = ordersState.find((o) => o.id === "mo-305");
        target.actual_quantity = Number(target.actual_quantity || 0) + Number(body.actual_quantity_produced);
        target.status = body.is_final === false ? "In_Progress" : "Completed";
        return json({ id: "prec-1", prodo_id: "mo-305", order_status: target.status }, 201);
      }
      if (path === "/api/quality" || path === "/api/quality/pending") {
        return json([]);
      }
      return json({});
    });

    await page.goto("/production?tab=orders");
    await expect(page.getByRole("button", { name: "Master BOM" })).toBeVisible();

    // 1. Open New Work Order modal and verify Master BOM auto-fills & scales
    await page.getByRole("button", { name: /New Work Order/i }).click();
    await page.locator("#order-product").selectOption("prod-1");
    await page.locator("#order-qty").fill("10");
    await expect(page.getByText("Master BOM Auto-Scaled")).toBeVisible();
    // 7 per unit * 10 planned = 70
    await expect(page.locator('input[placeholder="Qty"]').first()).toHaveValue("70");
    await page.getByRole("button", { name: "Create Work Order" }).click();

    // 2. Record Partial Shift Batch on MO-305
    const readyRow = page.locator("tbody tr", { hasText: "MO-305" });
    await expect(readyRow).toBeVisible();
    await readyRow.getByRole("button", { name: "Record Output" }).click();

    await page.locator("#actual-qty").fill("40");
    await page.getByRole("button", { name: /Partial Shift Batch/i }).click();
    await page.getByRole("button", { name: /Log Shift Batch to QC/i }).click();

    await expect(readyRow).toContainText("In Progress");
    await expect(readyRow).toContainText("40");
    await expect(readyRow.getByRole("button", { name: "Complete Order" })).toBeVisible();
  });

  test("QC Inspector can dispose failed inspection units as Rework and spawn a Rework Work Order", async ({ page }) => {
    await setupSession(page, "QC");

    const inspectionsState: any[] = [
      {
        id: "qc-401",
        prodo_id: "mo-301",
        inspection_date: "2026-12-10",
        inspector_name: "QC Lead",
        pass_quantity: 246,
        fail_quantity: 4,
        fail_disposition: "Pending",
      },
    ];
    const ordersState: any[] = [];

    await page.route("http://localhost:3001/api/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {}, po_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path === "/api/products" || path === "/api/materials") {
        return json([]);
      }
      if (path === "/api/production") {
        return json(ordersState);
      }
      if (path === "/api/quality/pending") {
        return json([]);
      }
      if (path === "/api/quality" && method === "GET") {
        return json(inspectionsState);
      }
      if (path === "/api/quality/qc-401/disposition" && method === "POST") {
        const body = req.postDataJSON();
        inspectionsState[0].fail_disposition = body.disposition;
        inspectionsState[0].rework_prodo_id = "mo-rework-1";
        ordersState.push({
          id: "mo-rework-1",
          product_id: "prod-1",
          product_sku: "PROD-AC-S10",
          product_name: "AC Split Standard 1PK",
          planned_quantity: 4,
          actual_quantity: null,
          status: "Planned",
          order_type: "Rework",
        });
        return json({ ...inspectionsState[0], rework_order: ordersState[0] });
      }
      return json({});
    });

    await page.goto("/quality");
    await page.getByRole("button", { name: /Inspection Records/i }).click();

    const failedRow = page.locator("tbody tr", { hasText: "QC-401" });
    await expect(failedRow).toBeVisible();
    await expect(failedRow).toContainText("Pending");

    await failedRow.getByRole("button", { name: "Dispose" }).click();
    await page.getByRole("button", { name: /Confirm Rework/i }).click();

    await expect(failedRow).toContainText("Rework");
  });
});

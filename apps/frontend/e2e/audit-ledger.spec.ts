import { test, expect } from "@playwright/test";

test.describe("Audit Trail - Inventory Transaction Ledger", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("token", "admin-token-123");
      localStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-1",
          name: "System Administrator",
          email: "admin@mfg.com",
          role: "Admin",
        })
      );
    });

    await page.route("http://localhost:3001/api/audit/logs*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: "aud-1",
            user_id: "u-1",
            user_name: "System Administrator",
            user_email: "admin@mfg.com",
            user_role: "Admin",
            action_type: "GOODS_RECEIPT",
            entity_name: "GOODS_RECEIPT",
            entity_id: "GR-9041",
            description: "Accepted inbound delivery",
            created_at: "2026-12-01T10:00:00.000Z",
          },
        ]),
      });
    });

    await page.route("http://localhost:3001/api/dashboard/summary", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { recent_failed_inspections: [] },
        }),
      });
    });
  });

  test("preserves backend /inventory/transactions payload with fewer than 20 rows without NaN", async ({ page }) => {
    await page.route("http://localhost:3001/api/inventory/transactions*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: "tx-live-1",
            material_id: "mat-4",
            material_sku: "MAT-COP-001",
            material_name: "Copper Tube for Refrigerant",
            unit: "m",
            transaction_type: "Receipt",
            quantity_change: 5000,
            reference_id: "GR-9041",
            created_at: "2026-12-01T09:30:00.000Z",
          },
          {
            id: "tx-live-2",
            material_id: "mat-19",
            material_sku: "MAT-ELC-004",
            material_name: "Rotary Compressor (R32, 1PK)",
            unit: "pcs",
            transaction_type: "Reservation",
            quantity_change: -200,
            reference_id: "MO-302",
            created_at: "2026-12-01T08:15:00.000Z",
          },
        ]),
      });
    });

    await page.goto("/audit");
    await page.getByRole("button", { name: /Inventory Transaction Ledger/i }).click();

    await expect(page.getByText("Copper Tube for Refrigerant")).toBeVisible();
    await expect(page.getByText("MAT-COP-001").first()).toBeVisible();
    await expect(page.getByText("+5,000 m")).toBeVisible();
    await expect(page.getByText("GR-9041")).toBeVisible();
    await expect(page.getByText("Rotary Compressor (R32, 1PK)")).toBeVisible();
    await expect(page.getByText("-200 pcs")).toBeVisible();
    await expect(page.getByText("MO-302")).toBeVisible();

    // Must never overwrite with 28 stock items or render NaN
    await expect(page.locator("tbody")).not.toContainText("NaN");
    await expect(page.locator("tbody tr")).toHaveCount(2);
  });

  test("falls back cleanly without NaN when /inventory/transactions returns empty array", async ({ page }) => {
    await page.route("http://localhost:3001/api/inventory/transactions*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });

    await page.goto("/audit");
    await page.getByRole("button", { name: /Inventory Transaction Ledger/i }).click();

    await expect(page.getByText("MAT-COP-001").first()).toBeVisible();
    await expect(page.locator("tbody")).not.toContainText("NaN");
    await expect(page.locator("tbody tr")).toHaveCount(6);
  });

  test("renders seeded mock transactions without NaN when backend is unreachable", async ({ page }) => {
    await page.route("http://localhost:3001/api/inventory/transactions*", async (route) => {
      await route.abort();
    });

    await page.goto("/audit");
    await page.getByRole("button", { name: /Inventory Transaction Ledger/i }).click();

    await expect(page.getByText("Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)").first()).toBeVisible();
    await expect(page.getByText("+5,000 m")).toBeVisible();
    await expect(page.getByText("GR-9041")).toBeVisible();
    await expect(page.locator("tbody")).not.toContainText("NaN");
    await expect(page.locator("tbody tr")).toHaveCount(6);
  });
});

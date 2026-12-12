import { test, expect } from "@playwright/test";

test.describe("Procurement — Supplier Management UI & RBAC", () => {
  test("Purchasing user can create, edit, filter inactive, and deactivate/reactivate suppliers", async ({ page }) => {
    const suppliersState = [
      { id: "sup-1", name: "PT Metal Nusantara", contact_info: "sales@metal.co.id", is_active: true },
      { id: "sup-2", name: "PT Legacy Valve", contact_info: "old@legacy.co.id", is_active: false },
    ];

    await page.addInitScript(() => {
      sessionStorage.setItem("token", "purchasing-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "usr-purchasing",
          name: "Purchasing User",
          email: "purchasing@mfg.com",
          role: "Purchasing",
        })
      );
    });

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
          quality: { recent_failed_inspections: [] },
        });
      }
      if (path === "/api/materials" || path === "/api/procurement/pr" || path === "/api/procurement/po") {
        return json([]);
      }
      if (path === "/api/suppliers" && method === "GET") {
        const includeInactive = url.searchParams.get("includeInactive") === "true";
        const visible = includeInactive ? suppliersState : suppliersState.filter((s) => s.is_active);
        return json([...visible].sort((a, b) => a.name.localeCompare(b.name)));
      }
      if (path === "/api/suppliers" && method === "POST") {
        const body = req.postDataJSON();
        const dup = suppliersState.find((s) => s.name.toLowerCase() === String(body.name || "").trim().toLowerCase());
        if (dup) {
          return json({ error: "Supplier already exists", code: "CONFLICT" }, 409);
        }
        const created = {
          id: `sup-${suppliersState.length + 1}`,
          name: String(body.name).trim(),
          contact_info: String(body.contact_info || "").trim(),
          is_active: body.is_active !== false,
        };
        suppliersState.push(created);
        return json(created, 201);
      }
      const patchMatch = path.match(/^\/api\/suppliers\/([^/]+)$/);
      if (patchMatch && method === "PATCH") {
        const id = patchMatch[1];
        const body = req.postDataJSON();
        const sup = suppliersState.find((s) => s.id === id);
        if (!sup) return json({ error: "Supplier not found", code: "NOT_FOUND" }, 404);
        if (body.name !== undefined) {
          const dup = suppliersState.find(
            (s) => s.id !== id && s.name.toLowerCase() === String(body.name).trim().toLowerCase()
          );
          if (dup) return json({ error: "Supplier already exists", code: "CONFLICT" }, 409);
          sup.name = String(body.name).trim();
        }
        if (body.contact_info !== undefined) sup.contact_info = String(body.contact_info).trim();
        if (body.is_active !== undefined) sup.is_active = Boolean(body.is_active);
        return json(sup, 200);
      }
      return json([]);
    });

    await page.goto("/procurement?tab=suppliers");

    // 1. Purchasing sees active supplier, centered Actions header over both buttons, and management controls
    await expect(page.getByRole("button", { name: "New Supplier" })).toBeVisible();
    await expect(page.getByRole("table").getByText("PT Metal Nusantara")).toBeVisible();
    await expect(page.getByRole("table").getByText("PT Legacy Valve")).toHaveCount(0);

    const actionsAlignment = await page.evaluate(() => {
      const th = document.querySelector("table thead th:last-child");
      const td = document.querySelector("table tbody tr td:last-child");
      if (!th || !td) return null;
      const thRect = th.getBoundingClientRect();
      const btnRects = Array.from(td.querySelectorAll("button"))
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width > 0);
      const minLeft = Math.min(...btnRects.map((r) => r.left));
      const maxRight = Math.max(...btnRects.map((r) => r.right));
      return {
        textAlign: getComputedStyle(th).textAlign,
        delta: Math.abs((thRect.left + thRect.width / 2) - (minLeft + maxRight) / 2),
      };
    });
    expect(actionsAlignment).not.toBeNull();
    expect(actionsAlignment!.textAlign).toBe("center");
    expect(actionsAlignment!.delta).toBeLessThanOrEqual(2);

    // 2. Duplicate supplier name returns clean 409 error inside modal
    await page.getByRole("button", { name: "New Supplier" }).click();
    await page.getByLabel(/Supplier Name/i).fill("PT Metal Nusantara");
    await page.getByRole("button", { name: "Create Supplier" }).click();
    await expect(page.getByRole("alert")).toContainText("Supplier already exists");

    // 3. Create new supplier successfully
    await page.getByLabel(/Supplier Name/i).fill("PT Chemcool Indonesia");
    await page.getByLabel(/Contact Info/i).fill("orders@chemcool.id");
    await page.getByRole("button", { name: "Create Supplier" }).click();
    await expect(page.getByRole("table").getByText("PT Chemcool Indonesia")).toBeVisible();
    await expect(page.getByRole("table").getByText("orders@chemcool.id")).toBeVisible();

    // 4. Edit supplier name and contact info
    await page.getByRole("button", { name: "Edit PT Chemcool Indonesia" }).click();
    await page.getByLabel(/Supplier Name/i).fill("PT Chemcool Nusantara");
    await page.getByLabel(/Contact Info/i).fill("procurement@chemcool.id");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByRole("table").getByText("PT Chemcool Nusantara")).toBeVisible();
    await expect(page.getByRole("table").getByText("procurement@chemcool.id")).toBeVisible();

    // 5. Deactivate supplier and reveal inactive entries via Show Inactive toggle
    await page.getByRole("button", { name: "Deactivate PT Chemcool Nusantara" }).click();
    await expect(page.getByRole("table").getByText("PT Chemcool Nusantara")).toHaveCount(0);

    await page.getByLabel("Show Inactive").check();
    await expect(page.getByRole("table").getByText("PT Chemcool Nusantara")).toBeVisible();
    await expect(page.getByRole("table").getByText("PT Legacy Valve")).toBeVisible();

    // 6. Reactivate supplier
    await page.getByRole("button", { name: "Activate PT Chemcool Nusantara" }).click();
    await page.getByLabel("Show Inactive").uncheck();
    await expect(page.getByRole("table").getByText("PT Chemcool Nusantara")).toBeVisible();
  });

  test("Manager sees Suppliers in read-only mode without create or edit actions", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "manager-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "usr-manager",
          name: "Operations Manager",
          email: "manager@mfg.com",
          role: "Manager",
        })
      );
    });

    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {}, po_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { recent_failed_inspections: [] },
        });
      }
      if (path === "/api/suppliers") {
        return json([
          { id: "sup-1", name: "PT Metal Nusantara", contact_info: "sales@metal.co.id", is_active: true },
        ]);
      }
      return json([]);
    });

    await page.goto("/procurement?tab=suppliers");

    await expect(page.getByRole("table").getByText("PT Metal Nusantara")).toBeVisible();
    await expect(page.getByText("Read-Only (Manager)")).toBeVisible();
    await expect(page.getByRole("button", { name: "New Supplier" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Edit PT Metal Nusantara/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Deactivate PT Metal Nusantara/i })).toHaveCount(0);
  });
});

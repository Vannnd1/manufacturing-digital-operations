import { test, expect } from "@playwright/test";

test.describe("Navigation & RBAC Operational Controls", () => {
  test("admin role sees full navigation suite including Audit", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "admin-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-1",
          name: "Lead Admin",
          email: "admin@mfg.com",
          role: "Admin",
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
          quality: { recent_failed_inspections: [] },
        }),
      });
    });

    await page.goto("/");

    // Verify all core nav items exist for Admin in the top pill bar and zero counts hide fake badges
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Procurement", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Stock", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manufacturing", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "People" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Reporting" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Audit" })).toBeVisible();

    // Bell dropdown reflects honest empty state when no active operational alerts exist
    await page.getByRole("button", { name: "Operational Notifications" }).click();
    await expect(page.getByText("All caught up")).toBeVisible();
  });

  test("navbar counters and operational alerts reflect live summary metrics", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    await page.route("http://localhost:3001/api/dashboard/summary", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          inventory: {
            low_stock_items: [
              { id: "m-1", name: "Copper Tube" },
              { id: "m-2", name: "R32 Gas" },
            ],
          },
          procurement: {
            pr_status_counts: { Pending: 1, Approved: 1, Fulfilled: 4 },
            po_status_counts: { Issued: 1, Completed: 2 },
          },
          production: {
            order_status_counts: { Planned: 1, In_Progress: 2, Completed: 5 },
          },
          quality: {
            recent_failed_inspections: [{ id: "qc-1", fail_quantity: 2 }],
          },
        }),
      });
    });

    await page.goto("/");

    await expect(page.getByRole("link", { name: "Procurement 3", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Stock 2", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manufacturing 3", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Operational Notifications" }).click();
    await expect(page.getByText("4 new")).toBeVisible();
    await expect(page.getByText("2 materials below reorder threshold")).toBeVisible();
    await expect(page.getByText("3 open procurement items")).toBeVisible();
    await expect(page.getByText("3 active work orders")).toBeVisible();
    await expect(page.getByText("1 quality inspection with defects")).toBeVisible();

    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect(page.getByText("4 new")).not.toBeVisible();
  });

  test("warehouse role is prevented from seeing restricted Audit item", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "warehouse-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-2",
          name: "Warehouse Officer",
          email: "warehouse@mfg.com",
          role: "Warehouse",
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
          quality: { recent_failed_inspections: [] },
        }),
      });
    });

    await page.goto("/");

    // Should see stock
    await expect(page.getByRole("link", { name: "Stock" })).toBeVisible();

    // Should NOT see Audit
    await expect(page.getByRole("link", { name: "Audit" })).not.toBeVisible();
  });

  test("quick utility dock renders operational tools", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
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
          quality: { recent_failed_inspections: [] },
        }),
      });
    });

    await page.goto("/");

    // Verify quick utility dock is visible
    const dock = page.getByRole("complementary", { name: "Quick Utility Dock" });
    await expect(dock).toBeVisible();
    await expect(dock.getByLabel("Search operations")).toBeVisible();
    await expect(dock.getByLabel("Quick Action")).toBeVisible();
    await expect(dock.getByLabel("Toggle theme mode")).toBeVisible();
    await expect(dock.getByLabel("Support")).toBeVisible();
    await expect(dock.getByLabel("Settings")).toBeVisible();

    // Verify theme mode toggle toggles dark mode, adds .dark to html, and shows toast
    await dock.getByLabel("Toggle theme mode").click();
    await expect(page.getByText(/Dark Mode.*active/i)).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Verify search modal opens, displays Quick Launcher (without Cadra), and can be closed via X button
    await dock.getByLabel("Search operations").click();
    await expect(page.getByPlaceholder("Search operations, materials, orders, or jump to page...")).toBeVisible();
    await expect(page.getByText("Quick Launcher")).toBeVisible();
    await expect(page.getByText("Cadra Quick Launcher")).not.toBeVisible();

    // Click the X cross button to cancel and close
    await page.getByLabel("Close search").click();
    await expect(page.getByPlaceholder("Search operations, materials, orders, or jump to page...")).not.toBeVisible();
  });

  test("navigating between pages updates header title and active route", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    // Mock responses for all routed pages
    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path.startsWith("/api/reports")) {
        return json({
          inventory_turnover: { total_movements: 0, receipts: 0, issues: 0, adjustments: 0 },
          procurement: { total_spend: 0, po_count: 0 },
          production: { total_orders: 0, completed_orders: 0, planned_quantity: 0, actual_yield: 0, overall_yield_rate: 0 },
          quality: { total_inspected: 0, passed_quantity: 0, failed_quantity: 0, overall_defect_rate: 0 },
        });
      }
      if (path.startsWith("/api/inventory/transactions")) {
        return json({ data: [], total: 0 });
      }
      if (path.startsWith("/api/audit")) {
        return json({ logs: [] });
      }
      return json([]);
    });

    await page.goto("/");

    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumb).toHaveText("Operations/Dashboard");

    // Navigate to Procurement & verify sub-tab URL + breadcrumb sync
    await page.getByRole("link", { name: "Procurement" }).click();
    await expect(page).toHaveURL("/procurement");
    await expect(breadcrumb).toHaveText("Operations/Procurement/Purchase Requests");
    await page.getByRole("button", { name: /Purchase Orders/i }).click();
    await expect(page).toHaveURL("/procurement?tab=po");
    await expect(breadcrumb).toHaveText("Operations/Procurement/Purchase Orders");
    await page.getByRole("button", { name: /Suppliers/i }).click();
    await expect(page).toHaveURL("/procurement?tab=suppliers");
    await expect(breadcrumb).toHaveText("Operations/Procurement/Suppliers");

    // Navigate to Stock -> Inventory Stock -> Material Master -> rollback via Stock
    await page.getByRole("link", { name: "Stock" }).click();
    await expect(page).toHaveURL("/inventory");
    await expect(breadcrumb).toHaveText("Operations/Stock/Inventory Stock");
    await page.getByRole("link", { name: /Material Master/i }).click();
    await expect(page).toHaveURL("/materials");
    await expect(breadcrumb).toHaveText("Operations/Stock/Material Master");
    await breadcrumb.getByRole("link", { name: "Stock" }).click();
    await expect(page).toHaveURL("/inventory");
    await expect(breadcrumb).toHaveText("Operations/Stock/Inventory Stock");

    // Navigate to Manufacturing & verify Scheduling -> Work Orders -> Quality Control
    await page.getByRole("link", { name: "Manufacturing" }).click();
    await expect(page).toHaveURL("/production");
    await expect(breadcrumb).toHaveText("Operations/Manufacturing/Scheduling");
    await page.getByRole("button", { name: /Work orders/i }).click();
    await expect(page).toHaveURL("/production?tab=orders");
    await expect(breadcrumb).toHaveText("Operations/Manufacturing/Work Orders");
    await page.getByRole("button", { name: /Quality control/i }).click();
    await expect(page).toHaveURL("/quality");
    await expect(breadcrumb).toHaveText("Operations/Manufacturing/Quality Control");
    await breadcrumb.getByRole("link", { name: "Manufacturing" }).click();
    await expect(page).toHaveURL("/production");
    await expect(breadcrumb).toHaveText("Operations/Manufacturing/Scheduling");

    // Navigate to People, Reporting, Audit -> match navbar labels without duplication
    await page.getByRole("link", { name: /People/i }).click();
    await expect(page).toHaveURL("/staff");
    await expect(breadcrumb).toHaveText("Operations/People");

    await page.getByRole("link", { name: "Reporting" }).click();
    await expect(page).toHaveURL("/reports");
    await expect(breadcrumb).toHaveText("Operations/Reporting");

    await page.getByRole("link", { name: "Audit" }).click();
    await expect(page).toHaveURL("/audit");
    await expect(breadcrumb).toHaveText("Operations/Audit");

    // Verify Support & Settings breadcrumbs are concise and consistent
    await page.getByRole("link", { name: "Support" }).click();
    await expect(page).toHaveURL("/support");
    await expect(breadcrumb).toHaveText("Operations/Support");
    await expect(page.getByText("Floor Operations Support")).toHaveCount(0);

    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(breadcrumb).toHaveText("Operations/Settings");

    // Legacy /orders link redirects cleanly to Work Orders tab
    await page.goto("/orders");
    await expect(page).toHaveURL("/production?tab=orders");
    await expect(breadcrumb).toHaveText("Operations/Manufacturing/Work Orders");

    // Verify breadcrumb root returns to Operations Dashboard
    await expect(breadcrumb.getByRole("link", { name: "Operations" })).toBeVisible();
    await breadcrumb.getByRole("link", { name: "Operations" }).click();
    await expect(page).toHaveURL("/");
    await expect(breadcrumb).toHaveText("Operations/Dashboard");
  });

  test("live operational telemetry clock pill is visible below top header across pages", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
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
          quality: { recent_failed_inspections: [] },
        }),
      });
    });
    await page.route("http://localhost:3001/api/materials*", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
    });
    await page.route("http://localhost:3001/api/inventory*", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
    });

    await page.goto("/");

    // Telemetry pill is visible on Dashboard
    const telemetryPill = page.getByLabel("Live floor telemetry");
    await expect(telemetryPill).toBeVisible();
    await expect(telemetryPill.getByText(/on the floor/i)).toBeVisible();
    await expect(telemetryPill.getByText(/on track/i)).toBeVisible();

    // Navigate to Inventory - telemetry pill still visible below header
    await page.getByRole("link", { name: "Stock" }).click();
    await expect(page).toHaveURL("/inventory");
    await expect(telemetryPill).toBeVisible();

    // Navigate to People / Staff - telemetry pill still visible and singular
    await page.getByRole("link", { name: "People" }).click();
    await expect(page).toHaveURL("/staff");
    await expect(telemetryPill).toBeVisible();
    // Ensure no duplicate pill in the page content
    await expect(page.getByLabel("Live floor telemetry")).toHaveCount(1);
  });

  test("interactive manufacturing gantt schedule displays timeline and allows shifting operations", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    await page.route("http://localhost:3001/api/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/dashboard/summary")) {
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
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([]),
        });
      }
    });

    await page.goto("/");
    await page.getByRole("link", { name: "Manufacturing" }).click();
    await expect(page).toHaveURL("/production");

    // Verify Scheduling view is rendered with dynamic live schedule summary
    await expect(page.getByText(/operations? running/i)).toBeVisible();
    await expect(page.getByText(/scheduled next/i)).toBeVisible();

    // Verify work orders in Gantt chart
    await expect(page.getByText("MO-301").first()).toBeVisible();
    await expect(page.getByText("MO-302").first()).toBeVisible();
    await expect(page.getByText("PROD-AC-S10").first()).toBeVisible();

    // Verify sub-operations
    await expect(page.getByText(/Copper tube bending & flaring/i).first()).toBeVisible();
    await expect(page.getByText(/R32 evacuation & charging/i).first()).toBeVisible();

    // Verify sidebar "On the floor now" & "Starting Next"
    await expect(page.getByText("On the floor now")).toBeVisible();
    await expect(page.getByText("Starting Next")).toBeVisible();

    // Test shifting operation forward via nudge button
    const nextBtn = page.getByTitle("Shift forward 1 day").first();
    await nextBtn.click({ force: true });
    await expect(page.getByText(/rescheduled to/i)).toBeVisible();

    // Test date navigation (next week and today)
    await page.getByTitle("Shift forward 1 week").click();
    await expect(page.getByText("Today")).toBeVisible();
    await page.getByText("Today").click();

    // Test Granularity: Switch to Month View
    await page.getByRole("button", { name: "Month" }).click();
    await expect(page.getByText("MO-301").first()).toBeVisible();

    // Test Granularity: Switch to Quarter View
    await page.getByRole("button", { name: "Quarter" }).click();
    await expect(page.getByText("WEEK OF").first()).toBeVisible();

    // Switch back to Week View
    await page.getByRole("button", { name: "Week" }).click();
    await expect(page.getByText(/\w{3} \d+ – (\w{3} )?\d+, \d{4}/)).toBeVisible();

    // Test Inspecting Operation in Right Sidebar
    await page.getByText("R32 evacuation & charging").first().click();
    await expect(page.getByText("Assigned To")).toBeVisible();
    await expect(page.getByText("Chain")).toBeVisible();
    await expect(page.getByText("+ 10%")).toBeVisible();

    // Test Progress Increment
    await page.getByRole("button", { name: "+ 10%" }).click();
    await expect(page.getByText(/Progress increased to/i)).toBeVisible();

    // Test Opening Work Order Modal from Sidebar
    await page.getByRole("button", { name: "Work order", exact: true }).click();
    await expect(page.getByText("Notes For The Floor")).toBeVisible();
    await expect(page.getByRole("button", { name: "Put on hold" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Complete" })).toBeVisible();

    // Close modal via "In schedule"
    await page.getByRole("button", { name: "In schedule" }).click();
    await expect(page.getByText(/Schedule verified on timeline/i)).toBeVisible();

    // Test Grouping: Switch to Work centers mode
    await page.getByRole("button", { name: "Work centers" }).click();
    await expect(page.getByText("Work Center").first()).toBeVisible();
    await expect(page.getByText("AC Tube Bending & Heat Exchanger").first()).toBeVisible();

    // Switch back to Orders mode
    await page.getByRole("button", { name: "Orders", exact: true }).click();
    await expect(page.getByText("Work Order").first()).toBeVisible();
  });

  test("procurement and manufacturing sub-tabs show live notification badges matching top navbar", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(body),
        });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: {
            pr_status_counts: { Pending: 1, Approved: 1, Fulfilled: 1 },
            po_status_counts: { Issued: 1, Partially_Received: 1, Completed: 1 },
          },
          production: {
            order_status_counts: { Planned: 1, Ready: 1, In_Progress: 1, Completed: 2 },
          },
          quality: {
            pending_inspections_count: 2,
            recent_failed_inspections: [],
          },
        });
      }
      if (path === "/api/procurement/pr") {
        return json([
          {
            id: "pr-pending-01",
            request_date: "2026-06-01T08:00:00Z",
            requester_name: "Andi",
            status: "Pending",
            items: [{ material_name: "Copper Tube", quantity: 50, unit: "m" }],
          },
          {
            id: "pr-approved-02",
            request_date: "2026-06-02T08:00:00Z",
            requester_name: "Budi",
            status: "Approved",
            items: [{ material_name: "Refrigerant R32", quantity: 10, unit: "cyl" }],
          },
          {
            id: "pr-done-03",
            request_date: "2026-05-29T08:00:00Z",
            requester_name: "Citra",
            status: "Fulfilled",
            items: [],
          },
        ]);
      }
      if (path === "/api/procurement/po") {
        return json([
          {
            id: "po-issued-01",
            issue_date: "2026-06-01T09:00:00Z",
            supplier_name: "PT Metal Nusantara",
            status: "Issued",
            items: [{ material_name: "Copper Tube", quantity: 50, unit: "m", unit_price: 12, received_quantity: 0 }],
          },
          {
            id: "po-partial-02",
            issue_date: "2026-06-02T09:00:00Z",
            supplier_name: "PT Chemcool",
            status: "Partially_Received",
            items: [{ material_name: "Refrigerant R32", quantity: 10, unit: "cyl", unit_price: 45, received_quantity: 4 }],
          },
          {
            id: "po-done-03",
            issue_date: "2026-05-25T09:00:00Z",
            supplier_name: "PT Coiltech",
            status: "Completed",
            items: [],
          },
        ]);
      }
      if (path === "/api/production") {
        return json([
          { id: "mo-plan-1", product_sku: "AC-100", product_name: "Inverter Unit 1PK", planned_quantity: 40, actual_quantity: null, status: "Planned" },
          { id: "mo-ready-2", product_sku: "AC-200", product_name: "Inverter Unit 1.5PK", planned_quantity: 30, actual_quantity: null, status: "Ready" },
          { id: "mo-run-3", product_sku: "AC-300", product_name: "Split Pro 2PK", planned_quantity: 25, actual_quantity: null, status: "In_Progress" },
          { id: "mo-done-4", product_sku: "AC-400", product_name: "Legacy Model A", planned_quantity: 20, actual_quantity: 20, status: "Completed" },
          { id: "mo-done-5", product_sku: "AC-500", product_name: "Legacy Model B", planned_quantity: 15, actual_quantity: 15, status: "Completed" },
        ]);
      }
      if (path === "/api/quality/pending") {
        return json([
          { id: "rec-01", product_name: "Inverter Unit 1PK", product_sku: "AC-100", completion_date: "2026-06-03T10:00:00Z", actual_quantity_produced: 40 },
          { id: "rec-02", product_name: "Split Pro 2PK", product_sku: "AC-300", completion_date: "2026-06-03T11:00:00Z", actual_quantity_produced: 25 },
        ]);
      }
      if (path === "/api/quality") {
        return json([
          { id: "qc-1", pass_quantity: 38, fail_quantity: 2, defect_reason: "Minor dent", inspection_date: "2026-06-02T14:00:00Z" },
          { id: "qc-2", pass_quantity: 20, fail_quantity: 0, defect_reason: "", inspection_date: "2026-06-01T14:00:00Z" },
        ]);
      }
      return json([]);
    });

    await page.goto("/procurement");
    await expect(page.getByRole("link", { name: "Procurement 4", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manufacturing 5", exact: true })).toBeVisible();

    await expect(page.getByLabel("Purchase Requests notifications: 2")).toBeVisible();
    await expect(page.getByLabel("Purchase Orders notifications: 2")).toBeVisible();
    await expect(page.getByText(/Needs attention:.*2 PR.*2 PO/i)).toBeVisible();
    await expect(page.getByRole("table").getByText("Needs approval")).toBeVisible();
    await expect(page.getByRole("table").getByText("Ready for PO")).toBeVisible();

    await page.getByRole("button", { name: /Needs action/i }).click();
    await expect(page.getByText("Citra")).not.toBeVisible();
    await expect(page.getByText("Andi")).toBeVisible();

    await page.getByRole("button", { name: /Purchase Orders/i }).click();
    await expect(page.getByRole("table").getByText("Awaiting receipt")).toBeVisible();
    await expect(page.getByRole("table").getByText("Remaining delivery")).toBeVisible();
    await page.getByRole("button", { name: /Needs receiving/i }).click();
    await expect(page.getByText("PT Coiltech")).not.toBeVisible();
    await expect(page.getByText("PT Metal Nusantara")).toBeVisible();

    await page.getByRole("link", { name: "Manufacturing 5", exact: true }).click();
    await expect(page).toHaveURL("/production");

    // Eager counts visible immediately on default Scheduling tab
    await expect(page.getByLabel("Work orders notifications: 3")).toBeVisible();
    await expect(page.getByLabel("Quality control notifications: 2")).toBeVisible();
    await expect(page.getByText(/Needs attention:.*3 Orders.*2 Pending QC/i)).toBeVisible();

    await page.getByRole("button", { name: /Work orders/i }).click();
    await expect(page.getByRole("table").getByText("Needs BOM check")).toBeVisible();
    await expect(page.getByRole("table").getByText("Ready to produce")).toBeVisible();
    await expect(page.getByRole("table").getByText("Needs output completion")).toBeVisible();
    await page.getByRole("button", { name: /Needs action/i }).click();
    await expect(page.getByText("Legacy Model A")).not.toBeVisible();
    await expect(page.getByText("Inverter Unit 1PK")).toBeVisible();

    await page.getByRole("button", { name: /Quality control/i }).click();
    await expect(page.getByLabel("Pending Inspections notifications: 2")).toBeVisible();
    await expect(page.getByText("1 defect")).toBeVisible();
  });

  test("procurement and manufacturing sub-tabs hide notification badges when queues are empty", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(body),
        });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: { Fulfilled: 1 }, po_status_counts: { Completed: 1 } },
          production: { order_status_counts: { Completed: 2 } },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path === "/api/procurement/pr") {
        return json([{ id: "pr-done", request_date: "2026-06-01T08:00:00Z", requester_name: "Citra", status: "Fulfilled", items: [] }]);
      }
      if (path === "/api/procurement/po") {
        return json([{ id: "po-done", issue_date: "2026-06-01T08:00:00Z", supplier_name: "PT Coiltech", status: "Completed", items: [] }]);
      }
      if (path === "/api/production") {
        return json([{ id: "mo-done", product_sku: "AC-400", product_name: "Legacy Model A", planned_quantity: 20, actual_quantity: 20, status: "Completed" }]);
      }
      return json([]);
    });

    await page.goto("/procurement");
    await expect(page.getByRole("link", { name: "Procurement", exact: true })).toBeVisible();
    await expect(page.locator("[aria-label*='notifications:']")).toHaveCount(0);
    await expect(page.getByText(/Needs attention:/i)).toHaveCount(0);

    await page.getByRole("link", { name: "Manufacturing", exact: true }).click();
    await expect(page).toHaveURL("/production");
    await expect(page.locator("[aria-label*='notifications:']")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Quality control", exact: true })).toBeVisible();
    await expect(page.getByText("Gate", { exact: true })).toHaveCount(0);
  });

  test("page content stays horizontally aligned when vertical scrollbar appears", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    const manyPrs = Array.from({ length: 30 }, (_, idx) => ({
      id: `pr-row-${idx + 1}`,
      request_date: "2026-06-01T08:00:00Z",
      requester_name: `Requester ${idx + 1}`,
      status: idx === 0 ? "Pending" : "Fulfilled",
      items: [{ material_name: "Copper Tube", quantity: 10, unit: "m" }],
    }));

    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: { Pending: 1, Fulfilled: 29 }, po_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path === "/api/procurement/pr") return json(manyPrs);
      return json([]);
    });

    await page.goto("/procurement");
    await expect(page.getByText("Requester 30")).toBeVisible();

    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    const boxWithScroll = await breadcrumb.boundingBox();

    // Filter down to 1 PR so vertical scrollbar disappears cleanly
    await page.getByRole("button", { name: /Needs action/i }).click();
    await expect(page.getByText("Requester 30")).not.toBeVisible();

    const boxWithoutScroll = await breadcrumb.boundingBox();
    expect(boxWithScroll).not.toBeNull();
    expect(boxWithoutScroll).not.toBeNull();
    expect(boxWithoutScroll!.x).toBe(boxWithScroll!.x);
  });

  test("operational tables fit desktop viewport without horizontal clipping of status or actions", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "superuser-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "u-super",
          name: "Superuser Owner",
          email: "superuser@mfg.com",
          role: "Superuser",
        })
      );
    });

    await page.route("http://localhost:3001/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (body: unknown) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

      if (path === "/api/dashboard/summary") {
        return json({
          inventory: {
            low_stock_items: [
              {
                id: "m-r32",
                sku: "MAT-ELC-005",
                name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)",
                unit: "cylinder",
                available_stock: 38,
                min_stock_threshold: 50,
              },
            ],
          },
          procurement: { pr_status_counts: {}, po_status_counts: { Issued: 1 } },
          production: { order_status_counts: { Planned: 1, In_Progress: 1, Completed: 1 } },
          quality: { pending_inspections_count: 0, recent_failed_inspections: [] },
        });
      }
      if (path === "/api/materials") {
        return json([
          {
            id: "mat-1",
            sku: "MAT-ELC-005",
            hs_code: "2903.39.90",
            name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)",
            unit: "cylinder",
            min_stock_threshold: 50,
            is_active: true,
          },
          {
            id: "mat-2",
            sku: "MAT-COP-001",
            hs_code: "7411.10.00",
            name: "Copper Tube 3/8 inch Seamless",
            unit: "m",
            min_stock_threshold: 200,
            is_active: true,
          },
        ]);
      }
      if (path === "/api/inventory") {
        return json([
          {
            material_id: "m-r32",
            sku: "MAT-ELC-005",
            hs_code: "2903.39.90",
            name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)",
            unit: "cylinder",
            available_stock: 38,
            reserved_stock: 10,
            min_stock_threshold: 50,
            status: "Low Stock",
          },
        ]);
      }
      if (path === "/api/procurement/po") {
        return json([
          {
            id: "po-long-01",
            issue_date: "2026-06-01T09:00:00Z",
            supplier_name: "PT Daikin Compressor & Refrigerant Indonesia",
            status: "Issued",
            items: [
              {
                material_name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)",
                quantity: 120,
                unit: "cylinder",
                unit_price: 88,
                received_quantity: 0,
              },
            ],
          },
        ]);
      }
      if (path === "/api/production") {
        return json([
          {
            id: "824ce2e2-0000-0000-0000-000000000001",
            product_sku: "PROD-AC-S10",
            product_name: "AC Split Standard 1PK (CS-PN10WKJ)",
            planned_quantity: 250,
            actual_quantity: 250,
            status: "Completed",
          },
          {
            id: "4d9ba112-0000-0000-0000-000000000002",
            product_sku: "PROD-AC-I15",
            product_name: "AC Split Inverter 1.5PK (CS-XU13WKPJ)",
            planned_quantity: 120,
            actual_quantity: null,
            status: "Planned",
          },
          {
            id: "90a7f312-0000-0000-0000-000000000003",
            product_sku: "PROD-AC-I10",
            product_name: "AC Split Inverter 1PK (CS-XU10WKPJ)",
            planned_quantity: 200,
            actual_quantity: null,
            status: "In_Progress",
          },
        ]);
      }
      return json([]);
    });

    const assertNoTableOverflow = async () => {
      const overflowStats = await page.evaluate(() =>
        Array.from(document.querySelectorAll("table")).map((table) => {
          const container = table.parentElement;
          const headers = Array.from(table.querySelectorAll("thead th"));
          const lastHeader = headers[headers.length - 1];
          const firstRowLastCell = table.querySelector("tbody tr td:last-child");
          let headerCenterDelta: number | null = null;
          if (lastHeader && firstRowLastCell) {
            const headerRect = lastHeader.getBoundingClientRect();
            const rects = Array.from(firstRowLastCell.querySelectorAll("button, a"))
              .map((el) => el.getBoundingClientRect())
              .filter((r) => r.width > 0);
            if (rects.length > 0) {
              const minLeft = Math.min(...rects.map((r) => r.left));
              const maxRight = Math.max(...rects.map((r) => r.right));
              const groupCenter = (minLeft + maxRight) / 2;
              const headerCenter = headerRect.left + headerRect.width / 2;
              headerCenterDelta = Math.abs(headerCenter - groupCenter);
            }
          }
          return {
            scrollWidth: container ? container.scrollWidth : table.scrollWidth,
            clientWidth: container ? container.clientWidth : table.clientWidth,
            actionText: lastHeader ? lastHeader.textContent?.trim() : "",
            actionAlign: lastHeader ? getComputedStyle(lastHeader).textAlign : "",
            headerCenterDelta,
          };
        })
      );
      expect(overflowStats.length).toBeGreaterThan(0);
      for (const stat of overflowStats) {
        expect(stat.scrollWidth).toBeLessThanOrEqual(stat.clientWidth);
        if (stat.actionText && /Action/i.test(stat.actionText)) {
          expect(stat.actionAlign).toBe("center");
          if (stat.headerCenterDelta !== null) {
            expect(stat.headerCenterDelta).toBeLessThanOrEqual(2);
          }
        }
      }
    };

    // 1. Dashboard Critical Inventory Shortages
    await page.goto("/");
    await expect(page.getByRole("table").getByText("Refrigerant R32 (Difluoromethane, 10kg Cylinder)")).toBeVisible();
    await assertNoTableOverflow();

    // 2. Inventory Stock & Material Master smooth switching + persistent tab badges
    await page.goto("/inventory");
    await expect(page.getByRole("table").getByText("MAT-ELC-005")).toBeVisible();
    await expect(page.getByLabel("Inventory Stock notifications: 1")).toBeVisible();
    await expect(page.getByLabel("Material Master count: 2")).toBeVisible();
    await assertNoTableOverflow();

    // Click Material Master tab -> both badges persist & switches smoothly with cached data
    await page.getByRole("link", { name: /Material Master/i }).click();
    await expect(page).toHaveURL("/materials");
    await expect(page.getByText("Loading material master data...")).toHaveCount(0);
    await expect(page.getByLabel("Inventory Stock notifications: 1")).toBeVisible();
    await expect(page.getByLabel("Material Master count: 2")).toBeVisible();
    await expect(page.getByRole("table").getByText("MAT-COP-001")).toBeVisible();
    await assertNoTableOverflow();

    // 3. Purchase Orders
    await page.goto("/procurement?tab=po");
    await expect(page.getByRole("table").getByText("PT Daikin Compressor & Refrigerant Indonesia")).toBeVisible();
    await assertNoTableOverflow();

    // 4. Work Orders
    await page.goto("/production?tab=orders");
    await expect(page.getByRole("table").getByText("AC Split Inverter 1PK (CS-XU10WKPJ)")).toBeVisible();
    await expect(page.getByRole("button", { name: "Complete Order" })).toBeVisible();
    await assertNoTableOverflow();

    // 5. People Roster
    await page.goto("/staff");
    await expect(page.getByRole("table").getByText("Staff Member")).toBeVisible();
    await assertNoTableOverflow();
  });

  test("RBAC banners and module access controls render clear English warnings per role", async ({ page }) => {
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

    await page.route("http://localhost:3001/api/products", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("http://localhost:3001/api/materials", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("http://localhost:3001/api/production", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("http://localhost:3001/api/quality**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("http://localhost:3001/api/procurement/**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    await page.route("http://localhost:3001/api/suppliers", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });

    // 1. QC role: passive Dashboard does not show noisy edit-restriction warning
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "qc-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({ id: "u-qc", name: "Quality Lead", email: "qc@mfg.com", role: "QC" })
      );
    });

    await page.goto("/");
    await expect(page.getByText(/Mode Lihat Saja/i)).toHaveCount(0);
    await expect(page.getByText("Read-Only Access:")).toHaveCount(0);

    // QC viewing Production Orders gets clear English Read-Only notice & no New Work Order button
    await page.goto("/production");
    await expect(page.getByText("Read-Only Access:")).toBeVisible();
    await expect(page.getByText(/Your role \(QC\) can monitor schedules and work orders/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "New Work Order" })).toHaveCount(0);

    // QC in Quality Control gets edit access without read-only banner
    await page.goto("/quality");
    await expect(page.getByText("Read-Only Access:")).toHaveCount(0);

    // QC navigating to Audit Trail hits clean English Module Access Restricted page
    await page.goto("/audit");
    await expect(page.getByText("Access Status: Restricted")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Module Access Restricted" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to Dashboard" })).toBeVisible();

    // 2. Warehouse role: Receiving Access notice on Procurement + hidden Quality sub-tab on Production
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "wh-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({ id: "u-wh", name: "Warehouse Officer", email: "warehouse@mfg.com", role: "Warehouse" })
      );
    });

    await page.goto("/procurement");
    await expect(page.getByText("Receiving Access:")).toBeVisible();
    await expect(page.getByText(/record Goods Receipts for issued POs/i)).toBeVisible();

    await page.goto("/production");
    await expect(page.getByRole("button", { name: "Work orders", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quality control", exact: true })).toHaveCount(0);

    // 3. IT Admin role: sees Read-Only Access on operational modules & retains People/Settings edit
    await page.addInitScript(() => {
      sessionStorage.setItem("token", "admin-token-123");
      sessionStorage.setItem(
        "user",
        JSON.stringify({ id: "u-admin", name: "IT Admin", email: "admin@mfg.com", role: "Admin" })
      );
    });

    await page.goto("/production");
    await expect(page.getByText("Read-Only Access:")).toBeVisible();
    await expect(page.getByRole("button", { name: "New Work Order" })).toHaveCount(0);

    await page.goto("/procurement");
    await expect(page.getByText("Read-Only Access:")).toBeVisible();
    await expect(page.getByRole("button", { name: /New PR/i })).toHaveCount(0);
  });
});

import { test, expect, type Page } from "@playwright/test";

async function mockAuthAndDashboard(
  page: Page,
  role: "Superuser" | "Admin" | "Manager" = "Superuser"
) {
  await page.addInitScript((userRole) => {
    sessionStorage.setItem("token", `${userRole.toLowerCase()}-token-123`);
    sessionStorage.setItem(
      "user",
      JSON.stringify({
        id: `usr-${userRole.toLowerCase()}`,
        name: "Lead Operations Admin",
        email: `${userRole.toLowerCase()}@mfg.com`,
        role: userRole,
      })
    );
  }, role);

  await page.route("http://localhost:3001/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/dashboard/summary") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          inventory: { low_stock_items: [] },
          procurement: { pr_status_counts: {}, po_status_counts: {} },
          production: { order_status_counts: {} },
          quality: { recent_failed_inspections: [] },
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
}

test.describe("Workforce Directory — Automatic Shift Floor Status", () => {
  test("updates per-person Floor Status and telemetry pill automatically as shifts start and end", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-06T09:00:00") });
    await mockAuthAndDashboard(page);

    await page.goto("/staff");

    const telemetryPill = page.getByLabel("Live floor telemetry");
    const felixRow = page.locator("tbody tr", { hasText: "Felix Wagner" });
    const lenaRow = page.locator("tbody tr", { hasText: "Lena Vogel" });
    const graceRow = page.locator("tbody tr", { hasText: "Grace Liu" });
    const elifRow = page.locator("tbody tr", { hasText: "Elif Demir" });
    const zoeRow = page.locator("tbody tr", { hasText: "Zoe Martin" });
    const nadiaRow = page.locator("tbody tr", { hasText: "Nadia Kusuma" });

    // 09:00 — Shift 1 & General Shift are On Floor, while Shift 2 & Shift 3 are inactive (Off Shift)
    await expect(felixRow).toContainText("On Floor");
    await expect(graceRow).toContainText("On Floor");
    await expect(lenaRow).toContainText("Off Shift");
    await expect(lenaRow).toContainText("Starts at 15:30 WIB");
    await expect(nadiaRow).toContainText("Off Shift");
    await expect(nadiaRow).toContainText("Shift ended at 07:00 WIB");
    await expect(elifRow).toContainText("Remote / Field Duty");
    await expect(zoeRow).toContainText("On Leave / Off Floor");
    await expect(telemetryPill).toContainText("18 on the floor");

    // 15:35 — Shift 1 ended at 15:30; Shift 2 started at 15:30; Shift 3 starts tonight at 23:00
    await page.clock.setFixedTime(new Date("2026-12-06T15:35:00"));
    await page.clock.runFor(1100);

    await expect(felixRow).toContainText("Off Shift");
    await expect(felixRow).toContainText("Shift ended at 15:30 WIB");
    await expect(lenaRow).toContainText("On Floor");
    await expect(lenaRow).toContainText("Shift 2 Active");
    await expect(nadiaRow).toContainText("Off Shift");
    await expect(nadiaRow).toContainText("Starts at 23:00 WIB");
    await expect(graceRow).toContainText("On Floor");
    await expect(telemetryPill).toContainText("8 on the floor");

    // 23:10 — Shift 2 & General Shift ended; lean Shift 3 night crew (3 staff) becomes active
    await page.clock.setFixedTime(new Date("2026-12-06T23:10:00"));
    await page.clock.runFor(1100);

    await expect(graceRow).toContainText("Off Shift");
    await expect(graceRow).toContainText("Shift ended at 17:00 WIB");
    await expect(lenaRow).toContainText("Off Shift");
    await expect(lenaRow).toContainText("Shift ended at 23:00 WIB");
    await expect(nadiaRow).toContainText("On Floor");
    await expect(nadiaRow).toContainText("Shift 3 Night Active");
    await expect(zoeRow).toContainText("On Leave / Off Floor");
    await expect(telemetryPill).toContainText("3 on the floor");

    // 01:30 (early morning) — Shift 3 skeleton crew remains active, daytime shifts off
    await page.clock.setFixedTime(new Date("2026-12-07T01:30:00"));
    await page.clock.runFor(1100);

    await expect(nadiaRow).toContainText("On Floor");
    await expect(felixRow).toContainText("Off Shift");
    await expect(felixRow).toContainText("Starts at 07:00 WIB");
    await expect(telemetryPill).toContainText("3 on the floor");

    // 07:05 — Shift 3 ends at 07:00 and Shift 1 starts at 07:00
    await page.clock.setFixedTime(new Date("2026-12-07T07:05:00"));
    await page.clock.runFor(1100);

    await expect(nadiaRow).toContainText("Off Shift");
    await expect(nadiaRow).toContainText("Shift ended at 07:00 WIB");
    await expect(felixRow).toContainText("On Floor");
    await expect(telemetryPill).toContainText("12 on the floor");
  });

  test("preserves manual status override during active shift and transitions to Off Shift when shift ends", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-06T10:00:00") });
    await mockAuthAndDashboard(page);

    await page.goto("/staff");

    const felixRow = page.locator("tbody tr", { hasText: "Felix Wagner" });
    await expect(felixRow).toContainText("On Floor");

    await felixRow.getByRole("button", { name: "Update" }).click();
    await page.getByRole("button", { name: /Working Remotely \/ Field Duty/i }).click();

    await expect(felixRow).toContainText("Remote / Field Duty");

    // Still within Shift 1 (14:00) — manual override remains intact
    await page.clock.setFixedTime(new Date("2026-12-06T14:00:00"));
    await page.clock.runFor(1100);
    await expect(felixRow).toContainText("Remote / Field Duty");

    // After Shift 1 ends (15:35) — automatically updates to Off Shift
    await page.clock.setFixedTime(new Date("2026-12-06T15:35:00"));
    await page.clock.runFor(1100);
    await expect(felixRow).toContainText("Off Shift");
    await expect(felixRow).toContainText("Shift ended at 15:30 WIB");
  });

  test("places On Floor personnel at the top of the directory", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-07T01:30:00") });
    await mockAuthAndDashboard(page, "Admin");

    await page.goto("/staff");

    const rows = page.locator("tbody tr");
    // At 01:30, only the 3 Shift 3 staff are On Floor, so they must appear as the first 3 rows
    await expect(rows.nth(0)).toContainText("On Floor");
    await expect(rows.nth(1)).toContainText("On Floor");
    await expect(rows.nth(2)).toContainText("On Floor");
    await expect(rows.nth(3)).not.toContainText("On Floor");
  });

  test("allows Manager, Admin, and Superuser to edit all employee profile fields", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-06T09:00:00") });
    await mockAuthAndDashboard(page, "Manager");

    await page.goto("/staff");

    const felixRow = page.locator("tbody tr", { hasText: "Felix Wagner" });
    await felixRow.getByRole("button", { name: "Details" }).click();

    await page.getByRole("button", { name: "Edit Profile" }).click();

    const form = page.locator("form");
    await form.getByPlaceholder("Full Name", { exact: true }).fill("Felix Wagner Sr.");
    await form.getByPlaceholder("PMI-XXX-000", { exact: true }).fill("PMI-AC-902");
    await form.getByPlaceholder("Role / Position", { exact: true }).fill("Senior AC Tooling Lead");
    await form.getByPlaceholder("Work Center", { exact: true }).fill("WC-AC-09 · Automated Brazing Cell");
    await form.getByPlaceholder("Plant / Bay Location", { exact: true }).fill("Plant 1 · Bay 9");
    await form.getByPlaceholder("e.g. 3.5 yrs", { exact: true }).fill("6.5 yrs");
    await form
      .getByPlaceholder("ISO 9001 Lead Auditor, Six Sigma Green Belt", { exact: true })
      .fill("CNC Master Level 3, ISO 9001");
    await form
      .getByPlaceholder("CNC Tube Bending, Line Balancing", { exact: true })
      .fill("Automated Brazing, PLC Diagnostics");

    // Reassign to Shift 2 so Floor Status immediately becomes Off Shift at 09:00
    await form.locator("select").nth(1).selectOption("Shift 2 (15:30 – 23:00 WIB)");
    await form.getByRole("button", { name: "Save Changes" }).click();

    const updatedRow = page.locator("tbody tr", { hasText: "Felix Wagner Sr." });
    await expect(updatedRow).toContainText("PMI-AC-902");
    await expect(updatedRow).toContainText("Senior AC Tooling Lead");
    await expect(updatedRow).toContainText("WC-AC-09 · Automated Brazing Cell");
    await expect(updatedRow).toContainText("Shift 2 (15:30 – 23:00 WIB)");
    await expect(updatedRow).toContainText("Off Shift");
    await expect(updatedRow).toContainText("CNC Master Level 3");
    await expect(updatedRow).toContainText("Automated Brazing");

    // Verify edits persist across reload
    await page.reload();
    await expect(page.locator("tbody tr", { hasText: "Felix Wagner Sr." })).toContainText("PMI-AC-902");
  });

  test("clicking telemetry pill opens On Floor staff view and pill stays visible when scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.clock.install({ time: new Date("2026-12-07T01:30:00") });
    await mockAuthAndDashboard(page, "Superuser");

    await page.goto("/");

    const telemetryPill = page.getByLabel("Live floor telemetry");
    await expect(telemetryPill).toBeVisible();
    await expect(telemetryPill).toContainText("3 on the floor");

    // Clicking the telemetry pill navigates to /staff?tab=present
    await telemetryPill.click();
    await expect(page).toHaveURL(/\/staff\?tab=present/);

    // Only the 3 On Floor staff members should be shown in the filtered table
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText("On Floor");

    // Switch to All Personnel tab so page is tall enough to scroll
    await page.getByRole("button", { name: /All Personnel/i }).click();
    await expect(page).toHaveURL("/staff");

    const beforeScroll = await telemetryPill.boundingBox();
    expect(beforeScroll).not.toBeNull();

    // Scroll the main content container down
    await page.evaluate(() => {
      const scroller = document.querySelector("main > div.overflow-y-auto");
      if (scroller) scroller.scrollTop = 600;
    });

    const scrolledTop = await page.evaluate(() => {
      const scroller = document.querySelector("main > div.overflow-y-auto");
      return scroller ? scroller.scrollTop : 0;
    });
    expect(scrolledTop).toBeGreaterThan(200);

    // Telemetry pill remains pinned inside the visible viewport below the top header
    await expect(telemetryPill).toBeVisible();
    const afterScroll = await telemetryPill.boundingBox();
    expect(afterScroll).not.toBeNull();
    expect(afterScroll!.y).toBeGreaterThanOrEqual(64);
    expect(afterScroll!.y).toBeLessThan(150);
  });

  test("allows authorized roles to add a new staff member and reset roster to defaults", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-06T09:00:00") });
    await mockAuthAndDashboard(page, "Manager");

    await page.goto("/staff");

    const telemetryPill = page.getByLabel("Live floor telemetry");
    await expect(telemetryPill).toContainText("18 on the floor");
    await expect(page.getByRole("button", { name: /All Personnel \(25\)/i })).toBeVisible();

    await page.getByRole("button", { name: "Add Staff" }).click();
    const dialog = page.getByRole("dialog", { name: "Add New Staff Member" });
    await expect(dialog).toBeVisible();

    // 1. Validation: submitting empty form shows error
    await dialog.getByRole("button", { name: "Add Staff Member" }).click();
    await expect(
      dialog.getByText("Name, Employee ID, Role, Work Center, Shift, Location, and Tenure are required.")
    ).toBeVisible();

    // 2. Duplicate Employee ID check
    await dialog.getByPlaceholder("Full Name").fill("Rina Kusuma");
    await dialog.getByPlaceholder("PMI-XXX-000").fill("PMI-AC-002");
    await dialog.getByPlaceholder("Role / Position").fill("HVAC Assembly Technician");
    await dialog.locator("select").nth(0).selectOption("AC Manufacturing");
    await dialog.locator("select").nth(1).selectOption("Shift 1 (07:00 – 15:30 WIB)");
    await dialog.getByPlaceholder("Work Center").fill("WC-AC-04 · Final Leak Test");
    await dialog.getByPlaceholder("Plant / Bay Location").fill("Line 1 · Bay B");
    await dialog.getByPlaceholder("e.g. 3.5 yrs").fill("1.0 yrs");
    await dialog.getByRole("button", { name: "Add Staff Member" }).click();
    await expect(
      dialog.getByText('Employee ID "PMI-AC-002" is already assigned to another staff member.')
    ).toBeVisible();

    // 3. Submit valid new staff member
    await dialog.getByPlaceholder("PMI-XXX-000").fill("PMI-AC-026");
    await dialog
      .getByPlaceholder("ISO 9001 Lead Auditor, Six Sigma Green Belt")
      .fill("Refrigerant Handling License");
    await dialog
      .getByPlaceholder("CNC Tube Bending, Line Balancing")
      .fill("Helium Leak Testing, Brazing");
    await dialog.getByRole("button", { name: "Add Staff Member" }).click();

    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("button", { name: /All Personnel \(26\)/i })).toBeVisible();
    await expect(telemetryPill).toContainText("19 on the floor");

    const newRow = page.locator("tbody tr", { hasText: "Rina Kusuma" });
    await expect(newRow).toContainText("PMI-AC-026");
    await expect(newRow).toContainText("On Floor");
    await expect(newRow).toContainText("Shift 1 (07:00 – 15:30 WIB)");

    // 4. Persists across reload
    await page.reload();
    await expect(page.getByRole("button", { name: /All Personnel \(26\)/i })).toBeVisible();
    await expect(page.locator("tbody tr", { hasText: "Rina Kusuma" })).toBeVisible();

    // 5. Reset Roster restores factory default 25 staff
    await page.getByRole("button", { name: "Reset Roster" }).click();
    await expect(page.getByRole("button", { name: /All Personnel \(25\)/i })).toBeVisible();
    await expect(page.locator("tbody tr", { hasText: "Rina Kusuma" })).toHaveCount(0);
    await expect(telemetryPill).toContainText("18 on the floor");
  });

  test("renders workforce department headcount and live floor status charts", async ({ page }) => {
    await mockAuthAndDashboard(page, "Manager");
    await page.goto("/staff");
    await expect(page.getByRole("img", { name: "Workforce headcount by department" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Workforce live floor status distribution" })).toBeVisible();
  });
});

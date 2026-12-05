import { test, expect, type Page } from "@playwright/test";

async function mockAuthAndDashboard(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("token", "superuser-token-123");
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: "usr-super",
        name: "Lead Operations Admin",
        email: "superuser@mfg.com",
        role: "Superuser",
      })
    );
  });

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

    // 09:00 — Shift 1 & General Shift are On Floor, while Shift 2 is inactive (Off Shift)
    await expect(felixRow).toContainText("On Floor");
    await expect(graceRow).toContainText("On Floor");
    await expect(lenaRow).toContainText("Off Shift");
    await expect(lenaRow).toContainText("Starts at 15:30 WIB");
    await expect(elifRow).toContainText("Remote / Field Duty");
    await expect(zoeRow).toContainText("On Leave / Off Floor");
    await expect(telemetryPill).toContainText("18 on the floor");

    // 15:35 — Shift 1 ended at 15:30; Shift 2 started at 15:30; General Shift still active until 17:00
    await page.clock.setFixedTime(new Date("2026-12-06T15:35:00"));
    await page.clock.runFor(1100);

    await expect(felixRow).toContainText("Off Shift");
    await expect(felixRow).toContainText("Shift ended at 15:30 WIB");
    await expect(lenaRow).toContainText("On Floor");
    await expect(lenaRow).toContainText("Shift 2 Active");
    await expect(graceRow).toContainText("On Floor");
    await expect(telemetryPill).toContainText("8 on the floor");

    // 23:10 — All shifts have ended
    await page.clock.setFixedTime(new Date("2026-12-06T23:10:00"));
    await page.clock.runFor(1100);

    await expect(graceRow).toContainText("Off Shift");
    await expect(graceRow).toContainText("Shift ended at 17:00 WIB");
    await expect(lenaRow).toContainText("Off Shift");
    await expect(lenaRow).toContainText("Shift ended at 23:00 WIB");
    await expect(zoeRow).toContainText("On Leave / Off Floor");
    await expect(telemetryPill).toContainText("0 on the floor");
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
});

import { test, expect } from "@playwright/test";

test.describe("Brand Accent Colour System", () => {
  test.beforeEach(async ({ page }) => {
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
      localStorage.setItem("mfg-theme-mode", "light");
      if (!localStorage.getItem("mfg-accent-color")) {
        localStorage.setItem("mfg-accent-color", "amber");
      }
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
      } else if (url.includes("/procurement/pr")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            {
              id: "pr-test-1",
              request_date: "2026-12-01T08:00:00.000Z",
              user_name: "Purchasing Lead",
              status: "Pending",
              items: [{ material_name: "Copper Tube", quantity: 100 }],
            },
          ]),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([]),
        });
      }
    });
  });

  test("switching accent updates top nav, CTAs, and live preview while locking semantic Approve/Reject & Warning colors", async ({ page }) => {
    await page.goto("/settings");

    // Navigate to Appearance tab
    await page.getByRole("button", { name: /Appearance/i }).click();

    // Switch to Cyan (#0284C7 -> rgb(2, 132, 199))
    await page.getByRole("button", { name: /Cyan/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-accent", "cyan");

    const liveCta = page.getByText("Primary CTA", { exact: true });
    await expect(liveCta).toHaveCSS("background-color", "rgb(2, 132, 199)");

    // Warning Alert badge stays Tailwind amber-800, NOT Cyan
    const warningBadge = page.getByText("Warning Alert", { exact: true });
    await expect(warningBadge).toHaveCSS("color", "oklch(0.473 0.137 46.201)");

    // Verify Procurement page keeps Approve green & Reject red even when Cyan accent is active
    await page.getByRole("link", { name: /Procurement/i }).click();
    await expect(page).toHaveURL("/procurement");

    const activeNav = page.getByRole("link", { name: /Procurement/i });
    await expect(activeNav).toHaveCSS("background-color", "rgb(2, 132, 199)");

    const newPrButton = page.getByRole("button", { name: /New PR/i });
    await expect(newPrButton).toHaveCSS("background-color", "rgb(2, 132, 199)");

    const approveBtn = page.getByRole("button", { name: "Approve", exact: true });
    const rejectBtn = page.getByRole("button", { name: "Reject", exact: true });
    await expect(approveBtn).toHaveCSS("background-color", "oklch(0.596 0.145 163.225)");
    await expect(rejectBtn).toHaveCSS("background-color", "oklch(0.577 0.245 27.325)");

    // Switch to Dark Mode + Mono accent: solid surfaces invert cleanly with dark text contrast
    await page.getByLabel("Settings").click();
    await page.getByRole("button", { name: /Appearance/i }).click();
    await page.getByText("Dark", { exact: true }).click();
    await page.getByRole("button", { name: /Mono/i }).click();

    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-accent", "mono");
    await expect(page.getByText("Primary CTA", { exact: true })).toHaveCSS("background-color", "rgb(244, 244, 245)");
    await expect(page.getByText("Primary CTA", { exact: true })).toHaveCSS("color", "rgb(24, 24, 27)");

    // Switch back to Light Mode with Mono accent: Quick Action (+) inside dark dock must stay crisp light (#F4F4F5), never #18181B black-on-black
    await page.getByText("Light", { exact: true }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-accent", "mono");
    const quickActionBtn = page.getByRole("complementary", { name: "Quick Utility Dock" }).getByLabel("Quick Action");
    await expect(quickActionBtn).toHaveCSS("color", "rgb(244, 244, 245)");
  });

  test("migrates retired coral accent in localStorage cleanly to cyan", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("mfg-accent-color", "coral");
    });

    await page.goto("/settings");
    await expect(page.locator("html")).toHaveAttribute("data-accent", "cyan");
  });
});

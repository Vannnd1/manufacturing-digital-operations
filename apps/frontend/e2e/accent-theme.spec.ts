import { test, expect } from "@playwright/test";

test.describe("Brand Accent Colour System", () => {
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
      localStorage.setItem("mfg-theme-mode", "light");
      localStorage.setItem("mfg-accent-color", "amber");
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
  });

  test("switching accent updates top nav, CTAs, and live preview in light and dark mode while preserving warning amber", async ({ page }) => {
    await page.goto("/settings");

    // Navigate to Appearance tab
    await page.getByRole("button", { name: /Appearance/i }).click();

    // Switch to Ocean blue (#2563EB -> rgb(37, 99, 235))
    await page.getByRole("button", { name: /Ocean/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-accent", "ocean");

    const liveCta = page.getByText("Primary CTA", { exact: true });
    await expect(liveCta).toHaveCSS("background-color", "rgb(37, 99, 235)");

    // Warning Alert badge stays Tailwind amber-800, NOT Ocean blue
    const warningBadge = page.getByText("Warning Alert", { exact: true });
    await expect(warningBadge).toHaveCSS("color", "oklch(0.473 0.137 46.201)");

    // Switch to Sage green (#059669 -> rgb(5, 150, 105)) and verify on another page's nav + primary CTA
    await page.getByRole("button", { name: /Sage/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-accent", "sage");

    await page.getByRole("link", { name: /Procurement/i }).click();
    await expect(page).toHaveURL("/procurement");

    const activeNav = page.getByRole("link", { name: /Procurement/i });
    await expect(activeNav).toHaveCSS("background-color", "rgb(5, 150, 105)");

    const newPrButton = page.getByRole("button", { name: /New PR/i });
    await expect(newPrButton).toHaveCSS("background-color", "rgb(5, 150, 105)");

    // Switch to Dark Mode + Mono accent: solid surfaces invert cleanly with dark text contrast
    await page.getByLabel("Settings").click();
    await page.getByRole("button", { name: /Appearance/i }).click();
    await page.getByText("Dark", { exact: true }).click();
    await page.getByRole("button", { name: /Mono/i }).click();

    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveAttribute("data-accent", "mono");
    await expect(page.getByText("Primary CTA", { exact: true })).toHaveCSS("background-color", "rgb(244, 244, 245)");
    await expect(page.getByText("Primary CTA", { exact: true })).toHaveCSS("color", "rgb(24, 24, 27)");
  });
});

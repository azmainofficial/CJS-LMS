import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Sign-in, bilingual toggle, RBAC redirects & WCAG AA", () => {
  test("renders /sign-in cleanly with zero console/page errors, zero overflow, mobile above-the-fold form, and WCAG AA compliance", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/sign-in", { waitUntil: "networkidle" });

    // Primary sign-in controls exist
    const emailInput = page.locator('input[name="email"]');
    const passwordInput = page.locator('input[name="password"]');
    const submitButton = page.locator('form button[type="submit"]').first();
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitButton).toBeVisible();

    // Zero horizontal overflow at both desktop (1440x900) and mobile (390x844)
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // On mobile (390x844), the sign-in form must sit above the fold
    if (testInfo.project.name === "mobile") {
      const box = await emailInput.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThan(844);
    }

    // axe-core WCAG 2.0/2.1 AA accessibility check (fail on serious or critical violations)
    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const seriousViolations = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      seriousViolations,
      seriousViolations
        .map(
          (v) =>
            `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
        )
        .join("\n"),
    ).toEqual([]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("EN/BN language toggle switches document locale cleanly and back", async ({ page }) => {
    await page.goto("/sign-in", { waitUntil: "networkidle" });

    // Switch to Bengali
    const bnButton = page.locator('header button[lang="bn"]');
    await expect(bnButton).toBeVisible();
    await bnButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");

    // Switch back to English
    const enButton = page.locator('header button[lang="en"]');
    await expect(enButton).toBeVisible();
    await enButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("unauthenticated access to protected role routes redirects to /sign-in", async ({
    page,
  }) => {
    for (const protectedPath of ["/student", "/teacher", "/admin"]) {
      await page.goto(protectedPath, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/sign-in/);
    }
  });

  test("/pending renders cleanly with zero overflow and WCAG AA compliance", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/pending", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const seriousViolations = axeResults.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(seriousViolations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

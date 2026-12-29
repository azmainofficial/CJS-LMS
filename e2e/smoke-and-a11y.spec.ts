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

    // Switch to Bengali. Server actions + revalidation can take a few seconds
    // on a loaded CI/local runner, so allow more than the default 5s.
    const bnButton = page.locator('header button[lang="bn"]');
    await expect(bnButton).toBeVisible();
    await bnButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn", { timeout: 15_000 });

    // Switch back to English
    const enButton = page.locator('header button[lang="en"]');
    await expect(enButton).toBeVisible();
    await enButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en", { timeout: 15_000 });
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

  test("CSP is nonce-based per request, signs scripts, and never allows unsafe-inline scripts", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const firstResponse = await page.goto("/sign-in", { waitUntil: "networkidle" });
    expect(firstResponse).not.toBeNull();
    const firstCsp = firstResponse!.headers()["content-security-policy"] ?? "";
    const firstNonce = firstCsp.match(/'nonce-([^']+)'/)?.[1];
    expect(firstNonce).toBeTruthy();

    const scriptSrc = firstCsp
      .split("; ")
      .find((directive) => directive.startsWith("script-src "));
    expect(scriptSrc).toContain(`'nonce-${firstNonce!}'`);
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(firstCsp).toContain("frame-ancestors 'none'");
    expect(firstCsp).toContain("object-src 'none'");

    // Only ONE CSP policy (no conflict between static next.config headers and proxy nonce policy)
    expect(firstCsp.match(/default-src/g) ?? []).toHaveLength(1);
    expect(firstCsp.match(/script-src/g) ?? []).toHaveLength(1);

    // Every inline script carries the per-request nonce (hydration stays intact)
    const inlineScripts = await page.evaluate(() =>
      Array.from(document.querySelectorAll("script"))
        .filter((s) => !s.getAttribute("src"))
        .map((s) => ({ nonce: s.nonce })),
    );
    expect(inlineScripts.length).toBeGreaterThan(0);
    for (const script of inlineScripts) {
      expect(script.nonce).toBe(firstNonce);
    }

    // Repeated requests receive fresh nonces (never a reused policy)
    const secondResponse = await page.reload({ waitUntil: "networkidle" });
    const secondCsp = secondResponse!.headers()["content-security-policy"] ?? "";
    const secondNonce = secondCsp.match(/'nonce-([^']+)'/)?.[1];
    expect(secondNonce).toBeTruthy();
    expect(secondNonce).not.toBe(firstNonce);

    // Optimistic redirect responses also carry CSP
    const redirectResponse = await page.request.get("/student", { maxRedirects: 0 });
    expect(redirectResponse.status()).toBe(307);
    expect(redirectResponse.headers()["location"]).toContain("/sign-in");
    expect(redirectResponse.headers()["content-security-policy"]).toContain("nonce-");

    expect(consoleErrors).toEqual([]);
  });
});

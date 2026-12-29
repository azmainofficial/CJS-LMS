import fs from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Authenticated Avatar Studio layout & touch-target checks.
 *
 * The default CI run has no database/session, so these checks are opt-in:
 * provide a Playwright storageState file for a student account via
 * `PLAYWRIGHT_STUDENT_STORAGE` (and optionally `PLAYWRIGHT_BASE_URL`) to run
 * them against a deployed or local instance. Without it the suite is skipped,
 * keeping the unauthenticated smoke suite green.
 */
const storagePath = process.env.PLAYWRIGHT_STUDENT_STORAGE;
const hasStorage = Boolean(storagePath && fs.existsSync(storagePath));

test.describe("Avatar studio — spin hint visibility, layout & touch targets", () => {
  test.skip(
    !hasStorage,
    "Set PLAYWRIGHT_STUDENT_STORAGE to a student storageState JSON to run authenticated avatar checks.",
  );

  test.use({
    storageState: storagePath,
  });

  test("hint is visible and never overlaps Wave/Jump/Spin/Dance; controls meet 44px touch targets", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/student/avatar", { waitUntil: "networkidle" });

    const hint = page.getByTestId("avatar-spin-hint");
    await expect(hint).toBeVisible();
    await expect(hint).toContainText(/Drag 360/i);

    const emoteLabels = ["Wave", "Jump", "Spin", "Dance"];
    const emoteButtons = emoteLabels.map((label) =>
      page.getByRole("button", { name: new RegExp(`^${label}$`, "i") }),
    );
    for (const button of emoteButtons) {
      await expect(button).toBeVisible();
      await expect(button).toBeEnabled();
    }

    const layout = await page.evaluate(() => {
      const rect = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
      };
      const hintEl = document.querySelector('[data-testid="avatar-spin-hint"]');
      const barEl = document.querySelector('[data-testid="avatar-emote-bar"]');
      const aside = document.querySelector("aside");
      if (!hintEl || !barEl || !aside) return null;

      const hintRect = rect(hintEl);
      const buttons = Array.from(barEl.querySelectorAll("button")).map((b) => ({
        label: (b.textContent ?? "").trim(),
        rect: rect(b),
      }));

      const overlap = buttons.some(
        ({ rect: b }) =>
          !(
            hintRect.right <= b.x ||
            hintRect.x >= b.right ||
            hintRect.bottom <= b.y ||
            hintRect.y >= b.bottom
          ),
      );
      const minGap = Math.min(...buttons.map(({ rect: b }) => b.y - hintRect.bottom));

      const style = getComputedStyle(hintEl);
      const parseRgb = (value: string) => {
        const m = value.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
      };
      const luminance = (c: { r: number; g: number; b: number }) => {
        const lin = [c.r, c.g, c.b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      };
      const fg = parseRgb(style.color);
      const bg = parseRgb(style.backgroundColor);
      let contrast = 0;
      if (fg && bg) {
        const l1 = luminance(fg);
        const l2 = luminance(bg);
        contrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      const asideRect = rect(aside);
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        hint: hintRect,
        aside: asideRect,
        overlap,
        minGap,
        bgAlpha: bg?.a ?? 0,
        contrast,
        buttons,
      };
    });

    expect(layout).not.toBeNull();
    const data = layout!;

    // Zero horizontal overflow at desktop (1440x900) and mobile (390x844)
    expect(data.scrollWidth).toBeLessThanOrEqual(data.innerWidth);

    // Hint fully on-screen inside the studio panel, solid (not translucent), AA contrast
    expect(data.hint.x).toBeGreaterThanOrEqual(0);
    expect(data.hint.right).toBeLessThanOrEqual(data.innerWidth);
    expect(data.hint.y).toBeGreaterThanOrEqual(data.aside.y);
    expect(data.hint.bottom).toBeLessThanOrEqual(data.aside.bottom);
    expect(data.bgAlpha).toBeGreaterThanOrEqual(0.95);
    expect(data.contrast).toBeGreaterThanOrEqual(4.5);

    // Hint never overlaps the emote bar and leaves a visible gap
    expect(data.overlap).toBe(false);
    expect(data.minGap).toBeGreaterThanOrEqual(4);

    // Wave/Jump/Spin/Dance buttons are >= 44x44 CSS px touch targets
    expect(data.buttons).toHaveLength(4);
    for (const button of data.buttons) {
      expect(button.rect.height, `${button.label} height`).toBeGreaterThanOrEqual(44);
      expect(button.rect.width, `${button.label} width`).toBeGreaterThanOrEqual(44);
    }

    // Top stage controls + wardrobe tabs + presets + secondary actions >= 44px high
    const controls = await page.evaluate(() => {
      const heightOf = (el: Element) => Math.round(el.getBoundingClientRect().height * 10) / 10;
      const buttons = Array.from(document.querySelectorAll("button"));
      const byText = (text: string) =>
        buttons.filter((b) => (b.textContent ?? "").trim().toLowerCase() === text.toLowerCase());
      const tablist = document.querySelector('[role="tablist"]');
      const tabs = tablist ? Array.from(tablist.querySelectorAll('[role="tab"]')) : [];
      const presets = Array.from(document.querySelectorAll("section button")).filter((b) =>
        /Robo Builder|Space Cadet|Circuit Ninja|Lab Genius|OG Classic/i.test(b.textContent ?? ""),
      );
      return {
        mode3d: byText("3D").map(heightOf),
        mode2d: byText("2D").map(heightOf),
        flip: byText("Back").concat(byText("Front")).map(heightOf),
        tabs: tabs.map(heightOf),
        presets: presets.map(heightOf),
        randomize: byText("Randomize").map(heightOf),
        reset: byText("Reset").map(heightOf),
      };
    });

    for (const [name, heights] of Object.entries(controls)) {
      expect(heights.length, `${name} controls found`).toBeGreaterThan(0);
      for (const h of heights) {
        expect(h, `${name} control height`).toBeGreaterThanOrEqual(44);
      }
    }

    // Switch to 2D and back to 3D without errors; emote interaction stays wired
    await page.getByRole("button", { name: /^2D$/ }).click();
    await expect(hint).toBeHidden();
    await page.getByRole("button", { name: /^3D$/ }).click();
    await expect(hint).toBeVisible();
    await page.getByRole("button", { name: /^Spin$/i }).click();
    await expect(hint).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

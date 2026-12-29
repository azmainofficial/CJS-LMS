import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  REPORT_LINK_TTL_DAYS,
  REPORT_TOKEN_LENGTH,
  buildWhatsAppShareUrl,
  clientIpFromHeaders,
  generateReportToken,
  hashReportToken,
  isReportLinkActive,
  normalizeWhatsAppPhone,
  reportLinkExpiry,
} from "@/lib/parent-report";

describe("generateReportToken", () => {
  it("returns 32 random bytes encoded as 43-char base64url", () => {
    const token = generateReportToken();
    expect(token).toHaveLength(REPORT_TOKEN_LENGTH);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toMatch(/[+/=]/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
  });

  it("is unique across many calls", () => {
    const tokens = new Set(Array.from({ length: 250 }, () => generateReportToken()));
    expect(tokens.size).toBe(250);
  });
});

describe("hashReportToken", () => {
  it("matches standard SHA-256 vectors as lowercase hex", () => {
    expect(hashReportToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(hashReportToken("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(hashReportToken("abc")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("matches Node crypto for unicode and multi-block inputs", () => {
    const samples = [
      generateReportToken(),
      "বাংলা রোবট 🚀 creative juniors",
      "a".repeat(55),
      "a".repeat(56),
      "a".repeat(64),
      "a".repeat(200),
    ];
    for (const sample of samples) {
      const expected = createHash("sha256").update(sample, "utf8").digest("hex");
      expect(hashReportToken(sample)).toBe(expected);
    }
  });

  it("is deterministic and sensitive to input changes", () => {
    const token = generateReportToken();
    expect(hashReportToken(token)).toBe(hashReportToken(token));
    expect(hashReportToken(`${token}x`)).not.toBe(hashReportToken(token));
  });
});

describe("report link expiry and active state", () => {
  const now = new Date("2026-12-27T10:00:00.000Z");

  it("expires exactly 180 days after the given instant", () => {
    expect(REPORT_LINK_TTL_DAYS).toBe(180);
    const expiry = reportLinkExpiry(now);
    expect(expiry.getTime() - now.getTime()).toBe(180 * 24 * 60 * 60 * 1000);
    expect(expiry.toISOString()).toBe("2027-06-25T10:00:00.000Z");
    // Input is not mutated.
    expect(now.toISOString()).toBe("2026-12-27T10:00:00.000Z");
  });

  it("is active only when not revoked and before the expiry boundary", () => {
    expect(
      isReportLinkActive(
        { expiresAt: new Date(now.getTime() + 1), revokedAt: null },
        now,
      ),
    ).toBe(true);
    expect(
      isReportLinkActive({ expiresAt: new Date(now.getTime() + 1000), revokedAt: null }, now),
    ).toBe(true);
    // Exactly at expiry is no longer active.
    expect(isReportLinkActive({ expiresAt: new Date(now.getTime()), revokedAt: null }, now)).toBe(
      false,
    );
    expect(
      isReportLinkActive({ expiresAt: new Date(now.getTime() - 1), revokedAt: null }, now),
    ).toBe(false);
  });

  it("is never active once revoked, even before expiry", () => {
    const future = new Date(now.getTime() + 60_000);
    expect(isReportLinkActive({ expiresAt: future, revokedAt: new Date(now.getTime() - 1) }, now)).toBe(
      false,
    );
    expect(isReportLinkActive({ expiresAt: future, revokedAt: now }, now)).toBe(false);
  });
});

describe("buildWhatsAppShareUrl", () => {
  const text = "Hello! Report: https://example.test/report/abc?x=1&y=বাংলা";

  it("normalizes Bangladeshi phone number shapes", () => {
    expect(normalizeWhatsAppPhone("01712345678")).toBe("8801712345678");
    expect(normalizeWhatsAppPhone("+880 1712-345678")).toBe("8801712345678");
    expect(normalizeWhatsAppPhone("8801712345678")).toBe("8801712345678");
    expect(normalizeWhatsAppPhone("1712345678")).toBe("8801712345678");
    expect(normalizeWhatsAppPhone("01712-345678")).toBe("8801712345678");
  });

  it("leaves other digit sequences as-is and strips punctuation", () => {
    expect(normalizeWhatsAppPhone("+1 (555) 123-4567")).toBe("15551234567");
    expect(normalizeWhatsAppPhone("0171234567")).toBe("0171234567");
    expect(normalizeWhatsAppPhone("")).toBe("");
    expect(normalizeWhatsAppPhone("not a phone")).toBe("");
  });

  it("builds a wa.me URL with encoded text", () => {
    expect(buildWhatsAppShareUrl("01712345678", "Hi there!")).toBe(
      "https://wa.me/8801712345678?text=Hi%20there!",
    );
    expect(buildWhatsAppShareUrl("+8801712345678", text)).toBe(
      `https://wa.me/8801712345678?text=${encodeURIComponent(text)}`,
    );
    expect(buildWhatsAppShareUrl("1712345678", text)).toBe(
      `https://wa.me/8801712345678?text=${encodeURIComponent(text)}`,
    );
  });

  it("supports an empty phone (WhatsApp contact picker) and encodes the text", () => {
    expect(buildWhatsAppShareUrl("", "Hello World")).toBe(
      "https://wa.me/?text=Hello%20World",
    );
    const url = buildWhatsAppShareUrl("", text);
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(url).not.toContain(" ");
    expect(url).not.toContain("বাংলা");
  });
});

describe("clientIpFromHeaders", () => {
  it("prefers x-vercel-forwarded-for over spoofable x-forwarded-for", () => {
    const headers = new Map<string, string>([
      ["x-vercel-forwarded-for", " 198.51.100.42 , 10.0.0.2"],
      ["x-forwarded-for", "203.0.113.7, 10.0.0.1"],
      ["x-real-ip", "198.51.100.9"],
    ]);
    expect(clientIpFromHeaders((name) => headers.get(name) ?? null)).toBe("198.51.100.42");
  });

  it("uses the first x-forwarded-for value when x-vercel-forwarded-for is absent", () => {
    const headers = new Map<string, string>([
      ["x-forwarded-for", " 203.0.113.7 , 10.0.0.1"],
      ["x-real-ip", "198.51.100.9"],
    ]);
    expect(clientIpFromHeaders((name) => headers.get(name) ?? null)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip and then unknown", () => {
    const realOnly = new Map<string, string>([["x-real-ip", "198.51.100.9"]]);
    expect(clientIpFromHeaders((name) => realOnly.get(name) ?? null)).toBe("198.51.100.9");

    const emptyForwarded = new Map<string, string>([
      ["x-forwarded-for", " , "],
      ["x-real-ip", " 198.51.100.10 "],
    ]);
    expect(clientIpFromHeaders((name) => emptyForwarded.get(name) ?? null)).toBe(
      "198.51.100.10",
    );

    expect(clientIpFromHeaders(() => null)).toBe("unknown");
  });
});

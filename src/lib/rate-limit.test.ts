import { describe, expect, it } from "vitest";
import {
  RATE_LIMIT_RULES,
  buildRateLimitKey,
  evaluateRateLimit,
} from "@/lib/rate-limit";

describe("buildRateLimitKey", () => {
  it("is deterministic, scoped and hides the raw subject", () => {
    const a = buildRateLimitKey("reaction", "student-123");
    const b = buildRateLimitKey("reaction", "student-123");
    const c = buildRateLimitKey("reaction", "student-456");
    const otherScope = buildRateLimitKey("report", "student-123");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(otherScope);
    expect(a.startsWith("reaction:")).toBe(true);
    expect(a).not.toContain("student-123");
    expect(a.split(":")[1]).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("evaluateRateLimit", () => {
  const rule = { limit: 3, windowSeconds: 60 };
  const now = new Date("2026-12-27T10:00:00.000Z");
  const expiresAt = new Date("2026-12-27T10:01:00.000Z");

  it("allows hits up to and including the limit", () => {
    expect(evaluateRateLimit(1, expiresAt, rule, now)).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 60,
    });
    expect(evaluateRateLimit(3, expiresAt, rule, now)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 60,
    });
  });

  it("blocks the first hit past the limit and reports retry-after", () => {
    const result = evaluateRateLimit(4, expiresAt, rule, now);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSeconds).toBe(60);
  });

  it("never returns a non-positive retry-after", () => {
    const expired = new Date("2026-12-27T09:59:00.000Z");
    expect(evaluateRateLimit(1, expired, rule, now).retryAfterSeconds).toBe(1);
  });
});

describe("RATE_LIMIT_RULES", () => {
  it("keeps every v2.2 limit positive", () => {
    for (const rule of Object.values(RATE_LIMIT_RULES)) {
      expect(rule.limit).toBeGreaterThan(0);
      expect(rule.windowSeconds).toBeGreaterThan(0);
    }
  });
});

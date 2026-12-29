import { describe, expect, it } from "vitest";
import { resolveAuthSecret } from "@/lib/auth-secret";

describe("resolveAuthSecret", () => {
  it("returns the trimmed AUTH_SECRET when present", () => {
    expect(
      resolveAuthSecret({
        NODE_ENV: "production",
        AUTH_SECRET: "  real-auth-secret-value-32-chars-min  ",
      }),
    ).toBe("real-auth-secret-value-32-chars-min");
  });

  it("never falls back to SUPABASE_JWT_SECRET", () => {
    expect(
      resolveAuthSecret({
        NODE_ENV: "development",
        SUPABASE_JWT_SECRET: "supabase-jwt-secret-that-must-not-be-used",
      }),
    ).toBeUndefined();
  });

  it("fails closed in production when AUTH_SECRET is missing or blank", () => {
    expect(() =>
      resolveAuthSecret({
        NODE_ENV: "production",
        SUPABASE_JWT_SECRET: "supabase-jwt-secret-that-must-not-be-used",
      }),
    ).toThrow(/AUTH_SECRET is required in production/);

    expect(() =>
      resolveAuthSecret({ NODE_ENV: "production", AUTH_SECRET: "   " }),
    ).toThrow(/AUTH_SECRET is required in production/);
  });

  it("does not leak secret values in the production error message", () => {
    try {
      resolveAuthSecret({
        NODE_ENV: "production",
        SUPABASE_JWT_SECRET: "super-secret-jwt-value",
      });
      expect.unreachable("expected production resolution to throw");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain("super-secret-jwt-value");
    }
  });

  it("allows development/test to omit AUTH_SECRET", () => {
    expect(resolveAuthSecret({ NODE_ENV: "development" })).toBeUndefined();
    expect(resolveAuthSecret({ NODE_ENV: "test" })).toBeUndefined();
  });
});

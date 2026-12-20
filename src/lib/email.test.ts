import { describe, expect, it } from "vitest";
import { normalizeEmail } from "./email";

describe("normalizeEmail", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeEmail("  Student@Example.com \n")).toBe("student@example.com");
  });

  it("lowercases for case-insensitive allowlist matching", () => {
    expect(normalizeEmail("ADMIN@CreativeJuniors.COM")).toBe("admin@creativejuniors.com");
  });
});

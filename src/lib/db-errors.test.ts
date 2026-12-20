import { describe, expect, it } from "vitest";
import { isUniqueViolation } from "./db-errors";

describe("isUniqueViolation", () => {
  it("detects a direct 23505 code", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
  });

  it("detects a wrapped Drizzle-style cause", () => {
    const outer = new Error("query failed", { cause: { code: "23505", message: "duplicate key" } });
    expect(isUniqueViolation(outer)).toBe(true);
  });

  it("ignores other errors and non-objects", () => {
    expect(isUniqueViolation(new Error("boom"))).toBe(false);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isUniqueViolation("23505")).toBe(false);
  });
});

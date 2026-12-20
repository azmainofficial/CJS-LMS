import { describe, expect, it } from "vitest";
import { isUuid } from "./uuid";

describe("isUuid", () => {
  it("accepts canonical UUIDs", () => {
    expect(isUuid("11111111-1111-4111-8111-111111111111")).toBe(true);
  });

  it("rejects non-UUID route values", () => {
    expect(isUuid("")).toBe(false);
    expect(isUuid("robotics-for-juniors")).toBe(false);
    expect(isUuid("11111111-1111-4111-8111-11111111111")).toBe(false);
  });
});

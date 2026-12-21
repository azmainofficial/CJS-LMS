import { describe, expect, it } from "vitest";
import { isIsoDateString, todayInSchoolTimezone } from "./dates";

describe("dates helpers", () => {
  it("validates strict YYYY-MM-DD calendar dates", () => {
    expect(isIsoDateString("2026-12-21")).toBe(true);
    expect(isIsoDateString("2026-02-29")).toBe(false); // 2026 is not a leap year
    expect(isIsoDateString("2024-02-29")).toBe(true);
    expect(isIsoDateString("21-12-2026")).toBe(false);
    expect(isIsoDateString("")).toBe(false);
  });

  it("computes today in Asia/Dhaka regardless of UTC rollover", () => {
    // 2026-12-20 20:00 UTC is already 2026-12-21 02:00 in Asia/Dhaka (+06:00)
    const instant = new Date("2026-12-20T20:00:00Z");
    expect(todayInSchoolTimezone(instant, "Asia/Dhaka")).toBe("2026-12-21");
    expect(todayInSchoolTimezone(instant, "UTC")).toBe("2026-12-20");
  });
});

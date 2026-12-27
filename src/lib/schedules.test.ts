import { describe, expect, it } from "vitest";
import { escapeCsvCell, parseScheduleInput } from "./schedule-utils";

describe("v2.1 schedule & CSV helpers", () => {
  it("parses valid ISO / datetime-local strings into Date", () => {
    const parsed = parseScheduleInput("2026-12-25T10:00");
    expect(parsed).toBeInstanceOf(Date);
    expect(Number.isNaN(parsed?.getTime())).toBe(false);
    expect(parseScheduleInput("not-a-date")).toBeNull();
    expect(parseScheduleInput("")).toBeNull();
  });

  it("escapes CSV cells safely (quotes, commas, and spreadsheet formula injection)", () => {
    expect(escapeCsvCell("Ada Lovelace")).toBe("Ada Lovelace");
    expect(escapeCsvCell("Hello, world")).toBe('"Hello, world"');
    expect(escapeCsvCell('She said "hi"')).toBe('"She said ""hi"""');
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+123")).toBe("'+123");
  });
});

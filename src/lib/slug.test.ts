import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("lowercases and dash-joins words", () => {
    expect(slugify("Robotics for Juniors!")).toBe("robotics-for-juniors");
  });

  it("collapses punctuation, symbols, and repeated whitespace", () => {
    expect(slugify("  IoT & Advanced Robotics — Level 1 ")).toBe("iot-advanced-robotics-level-1");
  });

  it("strips diacritics", () => {
    expect(slugify("Café Crème")).toBe("cafe-creme");
  });

  it("returns an empty string for Bengali-only input", () => {
    expect(slugify("রোবোটিক্স ফর জুনিয়র্স")).toBe("");
  });

  it("truncates without leaving a trailing dash", () => {
    const result = slugify("a".repeat(79) + " bbbbb", 80);
    expect(result).toBe("a".repeat(79));
    expect(result.length).toBeLessThanOrEqual(80);
  });
});

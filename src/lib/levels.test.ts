import { describe, expect, it } from "vitest";
import { LEVEL_BASE_XP, levelForXp, progressToNextLevel, xpForLevel } from "./levels";

describe("levels (D8 triangular curve)", () => {
  it("uses 50 as the base XP", () => {
    expect(LEVEL_BASE_XP).toBe(50);
  });

  it("computes total XP thresholds per level", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
    expect(xpForLevel(5)).toBe(1000);
  });

  it("maps XP boundaries to the right level", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(299)).toBe(2);
    expect(levelForXp(300)).toBe(3);
    expect(levelForXp(599)).toBe(3);
    expect(levelForXp(600)).toBe(4);
    expect(levelForXp(999)).toBe(4);
    expect(levelForXp(1000)).toBe(5);
  });

  it("reports progress toward the next level", () => {
    expect(progressToNextLevel(0)).toMatchObject({ level: 1, start: 0, next: 100, percent: 0 });
    expect(progressToNextLevel(50)).toMatchObject({ level: 1, percent: 50 });
    expect(progressToNextLevel(100)).toMatchObject({ level: 2, start: 100, next: 300, percent: 0 });
    expect(progressToNextLevel(200)).toMatchObject({ level: 2, percent: 50 });
    expect(progressToNextLevel(600)).toMatchObject({ level: 4, start: 600, next: 1000, percent: 0 });
  });
});

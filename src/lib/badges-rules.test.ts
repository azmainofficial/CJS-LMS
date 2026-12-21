import { describe, expect, it } from "vitest";
import { computeEarnedMilestoneCodes } from "./badges-rules";

describe("computeEarnedMilestoneCodes", () => {
  it("awards progressive mission-count milestones and course_champion", () => {
    expect(
      computeEarnedMilestoneCodes({
        totalCompletedMissions: 0,
        coursePublishedCount: 3,
        courseCompletedCount: 0,
      }),
    ).toEqual([]);

    expect(
      computeEarnedMilestoneCodes({
        totalCompletedMissions: 1,
        coursePublishedCount: 3,
        courseCompletedCount: 1,
      }),
    ).toEqual(["first_steps"]);

    expect(
      computeEarnedMilestoneCodes({
        totalCompletedMissions: 5,
        coursePublishedCount: 5,
        courseCompletedCount: 5,
      }),
    ).toEqual(["first_steps", "rising_builder", "course_champion"]);

    expect(
      computeEarnedMilestoneCodes({
        totalCompletedMissions: 10,
        coursePublishedCount: 12,
        courseCompletedCount: 10,
      }),
    ).toEqual(["first_steps", "rising_builder", "circuit_master"]);
  });
});

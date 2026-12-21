import { describe, expect, it } from "vitest";
import { computeNextMaxWatched, isVideoCompleted } from "./video-progress";

describe("computeNextMaxWatched", () => {
  it("never decreases maxWatchedSeconds and clamps to durationSeconds", () => {
    expect(
      computeNextMaxWatched({
        currentMax: 120,
        reportedSeconds: 50,
        durationSeconds: 300,
        earliestUnansweredPauseSeconds: null,
      }),
    ).toBe(120);

    expect(
      computeNextMaxWatched({
        currentMax: 120,
        reportedSeconds: 500,
        durationSeconds: 300,
        earliestUnansweredPauseSeconds: null,
      }),
    ).toBe(300);
  });

  it("caps progress at earliest unanswered pause point + 2 seconds", () => {
    expect(
      computeNextMaxWatched({
        currentMax: 10,
        reportedSeconds: 200,
        durationSeconds: 300,
        earliestUnansweredPauseSeconds: 60,
      }),
    ).toBe(62);
  });
});

describe("isVideoCompleted", () => {
  it("requires both full duration (-2s tolerance) and all pause points answered", () => {
    expect(
      isVideoCompleted({
        maxWatchedSeconds: 178,
        durationSeconds: 180,
        totalPausePoints: 2,
        answeredPausePoints: 2,
      }),
    ).toBe(true);

    expect(
      isVideoCompleted({
        maxWatchedSeconds: 177,
        durationSeconds: 180,
        totalPausePoints: 2,
        answeredPausePoints: 2,
      }),
    ).toBe(false);

    expect(
      isVideoCompleted({
        maxWatchedSeconds: 180,
        durationSeconds: 180,
        totalPausePoints: 2,
        answeredPausePoints: 1,
      }),
    ).toBe(false);
  });
});

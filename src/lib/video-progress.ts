/**
 * Pure video-progress helpers (docs/08-v1-architecture-blueprint.md §6.3, §9).
 */

/** Monotonically non-decreasing max-watched update, clamped to duration and earliest unanswered pause point. */
export function computeNextMaxWatched(params: {
  currentMax: number;
  reportedSeconds: number;
  durationSeconds: number;
  earliestUnansweredPauseSeconds: number | null;
}): number {
  const safeReported = Math.max(0, Math.floor(params.reportedSeconds));
  const pauseCap =
    params.earliestUnansweredPauseSeconds !== null
      ? Math.min(params.durationSeconds, params.earliestUnansweredPauseSeconds + 2)
      : params.durationSeconds;
  const bounded = Math.min(safeReported, params.durationSeconds, pauseCap);
  return Math.max(params.currentMax, bounded);
}

/**
 * Video completion rule (docs/08 §6.3 rule 5):
 * Full watch (`maxWatchedSeconds >= durationSeconds - 2`) AND every pause point answered.
 */
export function isVideoCompleted(params: {
  maxWatchedSeconds: number;
  durationSeconds: number;
  totalPausePoints: number;
  answeredPausePoints: number;
}): boolean {
  const watchedEnough = params.maxWatchedSeconds >= Math.max(0, params.durationSeconds - 2);
  const allPausesAnswered = params.answeredPausePoints >= params.totalPausePoints;
  return watchedEnough && allPausesAnswered;
}

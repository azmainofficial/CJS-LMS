/**
 * Pure milestone badge evaluation rules (docs/08-v1-architecture-blueprint.md §5.9, §6.6, §8 M6).
 */

export function computeEarnedMilestoneCodes(params: {
  totalCompletedMissions: number;
  coursePublishedCount: number;
  courseCompletedCount: number;
}): string[] {
  const earned: string[] = [];
  if (params.totalCompletedMissions >= 1) earned.push("first_steps");
  if (params.totalCompletedMissions >= 5) earned.push("rising_builder");
  if (params.totalCompletedMissions >= 10) earned.push("circuit_master");
  if (
    params.coursePublishedCount > 0 &&
    params.courseCompletedCount >= params.coursePublishedCount
  ) {
    earned.push("course_champion");
  }
  return earned;
}

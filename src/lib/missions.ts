import "server-only";

import { and, asc, eq, isNull } from "drizzle-orm";
import type { DbTransaction } from "@/db";
import { batches, enrollments, missions, studentMissionState } from "@/db/schema";

/**
 * Seeds one `student_mission_state` row per published mission in a course:
 * the lowest position becomes `available`, everything else starts `locked`.
 * Idempotent — relies on the (student_id, mission_id) unique index so retries
 * can never duplicate rows (docs/08 §2.2.4, §6.1).
 */
export async function seedMissionStatesForCourse(
  tx: DbTransaction,
  params: { studentId: string; courseId: string },
): Promise<void> {
  const published = await tx
    .select({ id: missions.id })
    .from(missions)
    .where(and(eq(missions.courseId, params.courseId), eq(missions.status, "published")))
    .orderBy(asc(missions.position));

  if (published.length === 0) return;

  const now = new Date();
  await tx
    .insert(studentMissionState)
    .values(
      published.map((mission, index) => ({
        studentId: params.studentId,
        missionId: mission.id,
        status: index === 0 ? ("available" as const) : ("locked" as const),
        unlockedAt: index === 0 ? now : null,
      })),
    )
    .onConflictDoNothing({
      target: [studentMissionState.studentId, studentMissionState.missionId],
    });
}

/**
 * Called inside `publishMission` (docs/08 §6.1): adds a `student_mission_state`
 * row for every actively enrolled student in any batch of `courseId`.
 * The mission starts `available` only if it is the lowest-position published
 * mission in that course; otherwise it starts `locked`. Existing rows are
 * never overwritten (`ON CONFLICT DO NOTHING`).
 */
export async function seedMissionStateForPublishedMission(
  tx: DbTransaction,
  params: { courseId: string; missionId: string },
): Promise<void> {
  const [firstPublished] = await tx
    .select({ id: missions.id })
    .from(missions)
    .where(and(eq(missions.courseId, params.courseId), eq(missions.status, "published")))
    .orderBy(asc(missions.position))
    .limit(1);

  const isFirstPublished = firstPublished?.id === params.missionId;

  const activeStudents = await tx
    .selectDistinct({ studentId: enrollments.studentId })
    .from(enrollments)
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(and(eq(batches.courseId, params.courseId), isNull(enrollments.removedAt)));

  if (activeStudents.length === 0) return;

  const now = new Date();
  await tx
    .insert(studentMissionState)
    .values(
      activeStudents.map((row) => ({
        studentId: row.studentId,
        missionId: params.missionId,
        status: isFirstPublished ? ("available" as const) : ("locked" as const),
        unlockedAt: isFirstPublished ? now : null,
      })),
    )
    .onConflictDoNothing({
      target: [studentMissionState.studentId, studentMissionState.missionId],
    });
}

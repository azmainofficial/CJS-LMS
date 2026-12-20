import "server-only";

import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/db";
import { missions, studentMissionState } from "@/db/schema";

/** Transaction handle passed by `db.transaction(async (tx) => ...)`. */
export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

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

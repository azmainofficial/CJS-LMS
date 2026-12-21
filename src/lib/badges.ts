import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import type { DbTransaction } from "@/db";
import {
  badges,
  missions,
  notifications,
  studentBadges,
  studentMissionState,
} from "@/db/schema";
import { computeEarnedMilestoneCodes } from "@/lib/badges-rules";

/**
 * Evaluates and idempotently awards milestone badges inside the teacher
 * approval transaction (docs/08 §6.6). Sends a `badge_awarded` notification
 * only for badges newly inserted on this call.
 */
export async function evaluateAndAwardMilestoneBadges(
  tx: DbTransaction,
  params: { studentId: string; courseId: string; actorId: string },
): Promise<string[]> {
  const [totalRow] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(studentMissionState)
    .where(
      and(
        eq(studentMissionState.studentId, params.studentId),
        eq(studentMissionState.status, "completed"),
      ),
    );

  const publishedRows = await tx
    .select({ id: missions.id })
    .from(missions)
    .where(and(eq(missions.courseId, params.courseId), eq(missions.status, "published")));

  let courseCompletedCount = 0;
  if (publishedRows.length > 0) {
    const [courseDoneRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(studentMissionState)
      .where(
        and(
          eq(studentMissionState.studentId, params.studentId),
          eq(studentMissionState.status, "completed"),
          inArray(
            studentMissionState.missionId,
            publishedRows.map((r) => r.id),
          ),
        ),
      );
    courseCompletedCount = courseDoneRow?.count ?? 0;
  }

  const eligibleCodes = computeEarnedMilestoneCodes({
    totalCompletedMissions: totalRow?.count ?? 0,
    coursePublishedCount: publishedRows.length,
    courseCompletedCount,
  });

  if (eligibleCodes.length === 0) return [];

  const badgeRows = await tx
    .select()
    .from(badges)
    .where(and(inArray(badges.code, eligibleCodes), eq(badges.isActive, true)));

  const newlyAwardedCodes: string[] = [];

  for (const badge of badgeRows) {
    const inserted = await tx
      .insert(studentBadges)
      .values({
        studentId: params.studentId,
        badgeId: badge.id,
        awardedBy: params.actorId,
      })
      .onConflictDoNothing({
        target: [studentBadges.studentId, studentBadges.badgeId],
      })
      .returning({ id: studentBadges.id });

    if (inserted.length > 0) {
      newlyAwardedCodes.push(badge.code);
      await tx.insert(notifications).values({
        userId: params.studentId,
        type: "badge_awarded",
        data: {
          badgeId: badge.id,
          badgeTitleEn: badge.titleEn,
          badgeTitleBn: badge.titleBn,
        },
      });
    }
  }

  return newlyAwardedCodes;
}

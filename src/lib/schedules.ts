import "server-only";

import { and, eq, inArray, isNull, lte } from "drizzle-orm";
import { getDb } from "@/db";
import {
  enrollments,
  missions,
  missionSchedules,
  notifications,
  studentMissionState,
} from "@/db/schema";

/**
 * Zero-cron lazy auto-unlock engine for scheduled batch chapters (v2.1).
 * Unlocks any published mission whose `unlockAt <= now` for all active students
 * in `batchId`, without downgrading already `available` or `completed` states.
 */
export async function applyDueMissionSchedulesForBatch(batchId: string): Promise<number> {
  const db = getDb();
  const now = new Date();

  const dueSchedules = await db
    .select({
      missionId: missionSchedules.missionId,
      titleEn: missions.titleEn,
      titleBn: missions.titleBn,
    })
    .from(missionSchedules)
    .innerJoin(missions, eq(missionSchedules.missionId, missions.id))
    .where(
      and(
        eq(missionSchedules.batchId, batchId),
        eq(missions.status, "published"),
        lte(missionSchedules.unlockAt, now),
      ),
    );

  if (dueSchedules.length === 0) return 0;

  const activeStudents = await db
    .select({ studentId: enrollments.studentId })
    .from(enrollments)
    .where(and(eq(enrollments.batchId, batchId), isNull(enrollments.removedAt)));

  if (activeStudents.length === 0) return 0;

  const studentIds = activeStudents.map((s) => s.studentId);
  const missionIds = dueSchedules.map((m) => m.missionId);
  const missionById = new Map(dueSchedules.map((m) => [m.missionId, m]));

  const existingStates = await db
    .select({
      id: studentMissionState.id,
      studentId: studentMissionState.studentId,
      missionId: studentMissionState.missionId,
      status: studentMissionState.status,
    })
    .from(studentMissionState)
    .where(
      and(
        inArray(studentMissionState.studentId, studentIds),
        inArray(studentMissionState.missionId, missionIds),
      ),
    );

  const stateByPair = new Map(
    existingStates.map((s) => [`${s.studentId}:${s.missionId}`, s]),
  );

  let unlockedCount = 0;

  for (const studentId of studentIds) {
    for (const missionId of missionIds) {
      const existing = stateByPair.get(`${studentId}:${missionId}`);
      if (existing && existing.status !== "locked") continue;

      if (!existing) {
        await db
          .insert(studentMissionState)
          .values({
            studentId,
            missionId,
            status: "available",
            unlockedAt: now,
          })
          .onConflictDoNothing();
      } else {
        await db
          .update(studentMissionState)
          .set({ status: "available", unlockedAt: now })
          .where(
            and(
              eq(studentMissionState.id, existing.id),
              eq(studentMissionState.status, "locked"),
            ),
          );
      }

      const info = missionById.get(missionId);
      if (info) {
        await db.insert(notifications).values({
          userId: studentId,
          type: "mission_unlocked",
          data: {
            missionId,
            missionTitleEn: info.titleEn,
            missionTitleBn: info.titleBn,
          },
        });
      }
      unlockedCount += 1;
    }
  }

  return unlockedCount;
}

/** Runs due schedule unlocks across all active batches for a single student. */
export async function applyDueMissionSchedulesForStudent(studentId: string): Promise<void> {
  const db = getDb();
  const activeBatches = await db
    .select({ batchId: enrollments.batchId })
    .from(enrollments)
    .where(and(eq(enrollments.studentId, studentId), isNull(enrollments.removedAt)));

  for (const b of activeBatches) {
    await applyDueMissionSchedulesForBatch(b.batchId);
  }
}

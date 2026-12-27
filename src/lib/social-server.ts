import "server-only";

import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { getDb, type Database, type DbTransaction } from "@/db";
import {
  batches,
  batchSettings,
  enrollments,
  missions,
  studentMissionState,
  teamGoals,
  xpEvents,
} from "@/db/schema";
import {
  DEFAULT_BATCH_SOCIAL_SETTINGS,
  weekWindow,
  type BatchLeaderboardRow,
  type BatchSocialSettings,
} from "@/lib/social";

/**
 * v2.2 (docs/11) — Server-only DB helpers for safe social features.
 * Not a `"use server"` module: these helpers accept a transaction handle so
 * Phase 2 can call `syncTeamGoalsForBatch(tx, batchId)` inside the submission
 * approval transaction.
 */

/** Accepts either the root database handle or a Drizzle transaction handle. */
export type SocialDb = Database | DbTransaction;

/** Reads per-batch social settings; missing row => leaderboard OFF, reactions ON. */
export async function getBatchSocialSettings(
  batchId: string,
  db: SocialDb = getDb(),
): Promise<BatchSocialSettings> {
  const [row] = await db
    .select({
      leaderboardEnabled: batchSettings.leaderboardEnabled,
      reactionsEnabled: batchSettings.reactionsEnabled,
    })
    .from(batchSettings)
    .where(eq(batchSettings.batchId, batchId))
    .limit(1);

  if (!row) return { ...DEFAULT_BATCH_SOCIAL_SETTINGS };
  return {
    leaderboardEnabled: row.leaderboardEnabled,
    reactionsEnabled: row.reactionsEnabled,
  };
}

/**
 * Weekly per-batch leaderboard rows: active (non-removed) enrolled students
 * with `SUM(xp_events.amount)` earned inside the current Monday-00:00
 * school-timezone week. Students with no XP this week still appear with 0.
 */
export async function getBatchWeeklyLeaderboardRows(
  batchId: string,
  now: Date = new Date(),
  db: SocialDb = getDb(),
): Promise<BatchLeaderboardRow[]> {
  const { start, end } = weekWindow(now);
  const rows = await db
    .select({
      studentId: enrollments.studentId,
      weeklyXp: sql<number>`coalesce(sum(${xpEvents.amount}), 0)::int`,
    })
    .from(enrollments)
    .leftJoin(
      xpEvents,
      and(
        eq(xpEvents.studentId, enrollments.studentId),
        gte(xpEvents.createdAt, start),
        lt(xpEvents.createdAt, end),
      ),
    )
    .where(and(eq(enrollments.batchId, batchId), isNull(enrollments.removedAt)))
    .groupBy(enrollments.studentId);

  return rows.map((row) => ({
    studentId: row.studentId,
    weeklyXp: Number(row.weeklyXp) || 0,
  }));
}

export interface TeamGoalWithProgress {
  id: string;
  batchId: string;
  titleEn: string;
  titleBn: string;
  targetChapters: number;
  completedAt: Date | null;
  createdAt: Date;
  progress: number;
}

interface CompletionRow {
  studentId: string;
  missionId: string;
  completedAt: Date;
}

async function loadBatchCourseCompletions(
  db: SocialDb,
  batchId: string,
  courseId: string,
): Promise<CompletionRow[]> {
  const rows = await db
    .select({
      studentId: studentMissionState.studentId,
      missionId: studentMissionState.missionId,
      completedAt: studentMissionState.completedAt,
    })
    .from(studentMissionState)
    .innerJoin(missions, eq(missions.id, studentMissionState.missionId))
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.studentId, studentMissionState.studentId),
        eq(enrollments.batchId, batchId),
        isNull(enrollments.removedAt),
      ),
    )
    .where(
      and(
        eq(missions.courseId, courseId),
        eq(studentMissionState.status, "completed"),
        isNotNull(studentMissionState.completedAt),
      ),
    );

  return rows.flatMap((row) =>
    row.completedAt
      ? [{ studentId: row.studentId, missionId: row.missionId, completedAt: row.completedAt }]
      : [],
  );
}

/** Counts distinct `student_mission_state` completions at/after `since`. */
function countCompletionsSince(completions: readonly CompletionRow[], since: Date): number {
  const sinceMs = since.getTime();
  const seen = new Set<string>();
  for (const completion of completions) {
    if (completion.completedAt.getTime() >= sinceMs) {
      seen.add(`${completion.studentId}:${completion.missionId}`);
    }
  }
  return seen.size;
}

/**
 * Loads all team goals for a batch with their live progress:
 * distinct `student_mission_state` rows completed at/after the goal's
 * `created_at` by non-removed enrolled students of the batch, on missions of
 * the batch's course. Ordered newest first.
 */
export async function getBatchTeamGoalsWithProgress(
  batchId: string,
  db: SocialDb = getDb(),
): Promise<TeamGoalWithProgress[]> {
  const [batch] = await db
    .select({ courseId: batches.courseId })
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);
  if (!batch) return [];

  const [goalRows, completions] = await Promise.all([
    db
      .select({
        id: teamGoals.id,
        batchId: teamGoals.batchId,
        titleEn: teamGoals.titleEn,
        titleBn: teamGoals.titleBn,
        targetChapters: teamGoals.targetChapters,
        completedAt: teamGoals.completedAt,
        createdAt: teamGoals.createdAt,
      })
      .from(teamGoals)
      .where(eq(teamGoals.batchId, batchId))
      .orderBy(desc(teamGoals.createdAt)),
    loadBatchCourseCompletions(db, batchId, batch.courseId),
  ]);

  return goalRows.map((goal) => ({
    ...goal,
    progress: countCompletionsSince(completions, goal.createdAt),
  }));
}

/**
 * Marks goals as completed (`completed_at` set once, never cleared) when their
 * live progress has reached `target_chapters`. Accepts a root DB or transaction
 * handle so callers can make it atomic with approvals/goal creation.
 * Returns the ids newly marked complete on this call.
 */
export async function syncTeamGoalsForBatch(
  writer: SocialDb,
  batchId: string,
  now: Date = new Date(),
): Promise<string[]> {
  const [batch] = await writer
    .select({ courseId: batches.courseId })
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);
  if (!batch) return [];

  const pendingGoals = await writer
    .select({
      id: teamGoals.id,
      targetChapters: teamGoals.targetChapters,
      createdAt: teamGoals.createdAt,
    })
    .from(teamGoals)
    .where(and(eq(teamGoals.batchId, batchId), isNull(teamGoals.completedAt)));
  if (pendingGoals.length === 0) return [];

  const completions = await loadBatchCourseCompletions(writer, batchId, batch.courseId);
  if (completions.length === 0) return [];

  const idsToComplete = pendingGoals
    .filter(
      (goal) => countCompletionsSince(completions, goal.createdAt) >= goal.targetChapters,
    )
    .map((goal) => goal.id);
  if (idsToComplete.length === 0) return [];

  const updated = await writer
    .update(teamGoals)
    .set({ completedAt: now })
    .where(and(inArray(teamGoals.id, idsToComplete), isNull(teamGoals.completedAt)))
    .returning({ id: teamGoals.id });

  return updated.map((row) => row.id);
}

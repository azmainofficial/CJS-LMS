"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  batches,
  batchSettings,
  enrollments,
  missions,
  studentMissionState,
  studentReactions,
  teamGoals,
  users,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireRole, requireTeacherBatch } from "@/lib/dal";
import { todayInSchoolTimezone } from "@/lib/dates";
import { buildRateLimitKey, consumeRateLimit, RATE_LIMIT_RULES } from "@/lib/rate-limit";
import { isReactionSticker, type ReactionStickerKey } from "@/lib/social";
import { getBatchSocialSettings, syncTeamGoalsForBatch } from "@/lib/social-server";
import { isUuid } from "@/lib/uuid";

/**
 * v2.2 (docs/11) — Safe social server actions: teacher batch social settings
 * (leaderboard / reactions toggles), class team goals, and preset sticker
 * reactions. Batch-scoped only, no free-text, no notifications.
 */

function revalidateBatchSocialPaths(batchId: string) {
  revalidatePath("/student/community");
  revalidatePath(`/teacher/batches/${batchId}/goals`);
  revalidatePath(`/teacher/batches/${batchId}`);
}

const updateBatchSocialSettingsSchema = z.object({
  batchId: z.uuid(),
  leaderboardEnabled: z.boolean(),
  reactionsEnabled: z.boolean(),
});

export type UpdateBatchSocialSettingsResult =
  | { ok: true }
  | { ok: false; error: "invalidInput" | "notFound" | "unknown" };

/** Teacher/Admin toggle for per-batch leaderboard and sticker reactions. */
export async function updateBatchSocialSettings(input: {
  batchId: string;
  leaderboardEnabled: boolean;
  reactionsEnabled: boolean;
}): Promise<UpdateBatchSocialSettingsResult> {
  const parsed = updateBatchSocialSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherBatch(parsed.data.batchId);

  try {
    const db = getDb();
    const now = new Date();
    const updated = await db.transaction(async (tx) => {
      const [batch] = await tx
        .select({ id: batches.id })
        .from(batches)
        .where(eq(batches.id, parsed.data.batchId))
        .limit(1);
      if (!batch) return false;

      await tx
        .insert(batchSettings)
        .values({
          batchId: batch.id,
          leaderboardEnabled: parsed.data.leaderboardEnabled,
          reactionsEnabled: parsed.data.reactionsEnabled,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: batchSettings.batchId,
          set: {
            leaderboardEnabled: parsed.data.leaderboardEnabled,
            reactionsEnabled: parsed.data.reactionsEnabled,
            updatedBy: actor.id,
            updatedAt: now,
          },
        });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "batch_settings.update",
        entityType: "batch_settings",
        entityId: batch.id,
        metadata: {
          batchId: batch.id,
          leaderboardEnabled: parsed.data.leaderboardEnabled,
          reactionsEnabled: parsed.data.reactionsEnabled,
        },
      });

      return true;
    });

    if (!updated) return { ok: false, error: "notFound" };

    revalidateBatchSocialPaths(parsed.data.batchId);
    return { ok: true };
  } catch (error) {
    console.error("updateBatchSocialSettings failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const createTeamGoalSchema = z.object({
  batchId: z.uuid(),
  titleEn: z.string().trim().min(1).max(160),
  titleBn: z.string().trim().min(1).max(160),
  targetChapters: z.coerce.number().int().min(1).max(1000),
});

export type CreateTeamGoalResult =
  | { ok: true; goalId: string }
  | { ok: false; error: "invalidInput" | "notFound" | "unknown" };

/** Teacher/Admin creates a shared chapter target for a batch. */
export async function createTeamGoal(input: {
  batchId: string;
  titleEn: string;
  titleBn: string;
  targetChapters: number;
}): Promise<CreateTeamGoalResult> {
  const parsed = createTeamGoalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherBatch(parsed.data.batchId);

  try {
    const db = getDb();
    const now = new Date();

    const goalId = await db.transaction(async (tx): Promise<string | null> => {
      const [batch] = await tx
        .select({ id: batches.id })
        .from(batches)
        .where(eq(batches.id, parsed.data.batchId))
        .limit(1);
      if (!batch) return null;

      const [goal] = await tx
        .insert(teamGoals)
        .values({
          batchId: batch.id,
          titleEn: parsed.data.titleEn,
          titleBn: parsed.data.titleBn,
          targetChapters: parsed.data.targetChapters,
          createdBy: actor.id,
          createdAt: now,
        })
        .returning({ id: teamGoals.id });

      if (!goal) return null;

      await writeAudit(tx, {
        actorId: actor.id,
        action: "team_goal.create",
        entityType: "team_goals",
        entityId: goal.id,
        metadata: {
          batchId: batch.id,
          targetChapters: parsed.data.targetChapters,
        },
      });

      await syncTeamGoalsForBatch(tx, batch.id, now);
      return goal.id;
    });

    if (!goalId) return { ok: false, error: "notFound" };

    revalidateBatchSocialPaths(parsed.data.batchId);
    return { ok: true, goalId };
  } catch (error) {
    console.error("createTeamGoal failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export type DeleteTeamGoalResult =
  | { ok: true }
  | { ok: false; error: "invalidInput" | "notFound" | "unknown" };

/** Teacher/Admin deletes a batch team goal. */
export async function deleteTeamGoal(goalId: string): Promise<DeleteTeamGoalResult> {
  // Require a staff role before validating input or probing whether any goal UUID exists.
  await requireRole("teacher", "admin");

  if (!isUuid(goalId)) return { ok: false, error: "invalidInput" };

  const db = getDb();
  let existing:
    | { id: string; batchId: string; targetChapters: number }
    | undefined;
  try {
    [existing] = await db
      .select({
        id: teamGoals.id,
        batchId: teamGoals.batchId,
        targetChapters: teamGoals.targetChapters,
      })
      .from(teamGoals)
      .where(eq(teamGoals.id, goalId))
      .limit(1);
  } catch (error) {
    console.error("deleteTeamGoal lookup failed:", error);
    return { ok: false, error: "unknown" };
  }
  if (!existing) return { ok: false, error: "notFound" };

  // Keep RBAC outside the mutation try/catch so notFound()/redirect() propagate.
  const actor = await requireTeacherBatch(existing.batchId);

  try {
    await db.transaction(async (tx) => {
      await tx.delete(teamGoals).where(eq(teamGoals.id, existing.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "team_goal.delete",
        entityType: "team_goals",
        entityId: existing.id,
        metadata: {
          batchId: existing.batchId,
          targetChapters: existing.targetChapters,
        },
      });
    });

    revalidateBatchSocialPaths(existing.batchId);
    return { ok: true };
  } catch (error) {
    console.error("deleteTeamGoal failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const sendStickerReactionSchema = z.object({
  batchId: z.uuid(),
  toStudentId: z.uuid(),
  missionId: z.uuid(),
  sticker: z.string(),
});

export type SendStickerReactionResult =
  | { ok: true; sticker: ReactionStickerKey }
  | { ok: false; error: "rateLimited"; retryAfterSeconds: number }
  | { ok: false; error: "invalidInput" | "notAllowed" | "reactionsDisabled" | "unknown" };

/**
 * Student sends one preset sticker reaction to a classmate's completed
 * chapter in the same batch. One sticker per giver→receiver→mission (re-sending
 * updates it); daily cap of 20 per student per school-timezone day.
 */
export async function sendStickerReaction(input: {
  batchId: string;
  toStudentId: string;
  missionId: string;
  sticker: string;
}): Promise<SendStickerReactionResult> {
  const student = await requireRole("student");

  const parsed = sendStickerReactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  if (!isReactionSticker(parsed.data.sticker)) {
    return { ok: false, error: "invalidInput" };
  }
  if (student.id === parsed.data.toStudentId) {
    return { ok: false, error: "notAllowed" };
  }

  const sticker: ReactionStickerKey = parsed.data.sticker;

  try {
    const now = new Date();
    const db = getDb();

    const result = await db.transaction(async (tx): Promise<SendStickerReactionResult> => {
      const [batch] = await tx
        .select({ id: batches.id, courseId: batches.courseId })
        .from(batches)
        .where(eq(batches.id, parsed.data.batchId))
        .limit(1);
      if (!batch) return { ok: false, error: "notAllowed" };

      const settings = await getBatchSocialSettings(batch.id, tx);
      if (!settings.reactionsEnabled) {
        return { ok: false, error: "reactionsDisabled" };
      }

      const [callerEnrollment] = await tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.batchId, batch.id),
            eq(enrollments.studentId, student.id),
            isNull(enrollments.removedAt),
          ),
        )
        .limit(1);
      if (!callerEnrollment) return { ok: false, error: "notAllowed" };

      const [recipient] = await tx
        .select({ id: users.id })
        .from(enrollments)
        .innerJoin(users, eq(users.id, enrollments.studentId))
        .where(
          and(
            eq(enrollments.batchId, batch.id),
            eq(enrollments.studentId, parsed.data.toStudentId),
            isNull(enrollments.removedAt),
            eq(users.role, "student"),
            eq(users.isActive, true),
          ),
        )
        .limit(1);
      if (!recipient) return { ok: false, error: "notAllowed" };

      const [mission] = await tx
        .select({ id: missions.id })
        .from(missions)
        .where(
          and(
            eq(missions.id, parsed.data.missionId),
            eq(missions.courseId, batch.courseId),
            eq(missions.status, "published"),
          ),
        )
        .limit(1);
      if (!mission) return { ok: false, error: "notAllowed" };

      const [completion] = await tx
        .select({ id: studentMissionState.id })
        .from(studentMissionState)
        .where(
          and(
            eq(studentMissionState.studentId, recipient.id),
            eq(studentMissionState.missionId, mission.id),
            eq(studentMissionState.status, "completed"),
          ),
        )
        .limit(1);
      if (!completion) return { ok: false, error: "notAllowed" };

      const rateLimit = await consumeRateLimit(
        tx,
        buildRateLimitKey("reaction", `${student.id}:${todayInSchoolTimezone(now)}`),
        RATE_LIMIT_RULES.stickerReactionDaily,
        now,
      );
      if (!rateLimit.allowed) {
        return {
          ok: false,
          error: "rateLimited",
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        };
      }

      await tx
        .insert(studentReactions)
        .values({
          batchId: batch.id,
          fromStudentId: student.id,
          toStudentId: recipient.id,
          missionId: mission.id,
          sticker,
        })
        .onConflictDoUpdate({
          target: [
            studentReactions.fromStudentId,
            studentReactions.toStudentId,
            studentReactions.missionId,
          ],
          set: { sticker },
        });

      return { ok: true, sticker };
    });

    if (result.ok) {
      revalidatePath("/student/community");
    }
    return result;
  } catch (error) {
    console.error("sendStickerReaction failed:", error);
    return { ok: false, error: "unknown" };
  }
}

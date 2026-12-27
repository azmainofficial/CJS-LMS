"use server";

import { revalidatePath } from "next/cache";
import { and, asc, desc, eq, gt, inArray, isNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  badges,
  batches,
  coinEvents,
  enrollments,
  missions,
  notifications,
  quizAttempts,
  quizzes,
  studentBadges,
  studentMissionState,
  submissionMedia,
  submissions,
  users,
  xpEvents,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { evaluateAndAwardMilestoneBadges } from "@/lib/badges";
import { issueCourseCertificateIfEligible } from "@/lib/certificates";
import { hasStudentMissionAccess, requireRole } from "@/lib/dal";
import { getEconomySettings } from "@/lib/economy-store";
import { MAX_PHOTOS_PER_SUBMISSION } from "@/lib/r2";
import { syncTeamGoalsForBatch } from "@/lib/social-server";
import { deleteStoredMediaObject } from "@/lib/supabase-storage";

const MAX_VIDEOS_PER_SUBMISSION = 1;
const MAX_TOTAL_MEDIA_PER_SUBMISSION = MAX_PHOTOS_PER_SUBMISSION + MAX_VIDEOS_PER_SUBMISSION;

const submitWorkSchema = z.object({
  missionId: z.uuid(),
  textAnswer: z.string().trim().min(1).max(2000),
  mediaIds: z.array(z.uuid()).max(MAX_TOTAL_MEDIA_PER_SUBMISSION).default([]),
});

export type SubmitWorkResult =
  | { ok: true; submissionId: string }
  | {
      ok: false;
      error:
        | "invalidInput"
        | "forbidden"
        | "quizNotPassed"
        | "pendingReviewExists"
        | "invalidMedia"
        | "unknown";
    };

/**
 * Student submits hands-on mission work (text + up to 3 uploaded photos).
 * Docs/08 §6.5, §6.9.
 */
export async function submitMissionWork(input: {
  missionId: string;
  textAnswer: string;
  mediaIds: string[];
}): Promise<SubmitWorkResult> {
  const student = await requireRole("student");
  const parsed = submitWorkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const uniqueMediaIds = Array.from(new Set(parsed.data.mediaIds));

  try {
    const canAccess = await hasStudentMissionAccess(student.id, parsed.data.missionId);
    if (!canAccess) return { ok: false, error: "forbidden" };

    const res = await getDb().transaction(async (tx): Promise<SubmitWorkResult> => {
      // Ensure quiz passed before accepting submission
      const [quiz] = await tx
        .select({ id: quizzes.id })
        .from(quizzes)
        .where(eq(quizzes.missionId, parsed.data.missionId))
        .limit(1);
      if (quiz) {
        const [passed] = await tx
          .select({ id: quizAttempts.id })
          .from(quizAttempts)
          .where(
            and(
              eq(quizAttempts.quizId, quiz.id),
              eq(quizAttempts.studentId, student.id),
              eq(quizAttempts.passed, true),
            ),
          )
          .limit(1);
        if (!passed) return { ok: false, error: "quizNotPassed" };
      }

      // Block duplicate submission if one is already waiting for teacher review
      const [latest] = await tx
        .select({ status: submissions.status })
        .from(submissions)
        .where(
          and(
            eq(submissions.missionId, parsed.data.missionId),
            eq(submissions.studentId, student.id),
          ),
        )
        .orderBy(desc(submissions.attemptNumber))
        .limit(1);

      if (latest?.status === "submitted") {
        return { ok: false, error: "pendingReviewExists" };
      }

      // Verify media ownership, mission match, ready status, unattached state, and kind limits
      if (uniqueMediaIds.length > 0) {
        const ownedMedia = await tx
          .select({ id: submissionMedia.id, kind: submissionMedia.kind })
          .from(submissionMedia)
          .where(
            and(
              inArray(submissionMedia.id, uniqueMediaIds),
              eq(submissionMedia.studentId, student.id),
              eq(submissionMedia.missionId, parsed.data.missionId),
              eq(submissionMedia.status, "ready"),
              isNull(submissionMedia.submissionId),
            ),
          );
        if (ownedMedia.length !== uniqueMediaIds.length) {
          return { ok: false, error: "invalidMedia" };
        }
        const photoCount = ownedMedia.filter((m) => m.kind === "photo").length;
        const videoCount = ownedMedia.filter((m) => m.kind === "video").length;
        if (photoCount > MAX_PHOTOS_PER_SUBMISSION || videoCount > MAX_VIDEOS_PER_SUBMISSION) {
          return { ok: false, error: "invalidMedia" };
        }
      }

      const [maxNum] = await tx
        .select({ maxAttempt: max(submissions.attemptNumber) })
        .from(submissions)
        .where(
          and(
            eq(submissions.missionId, parsed.data.missionId),
            eq(submissions.studentId, student.id),
          ),
        );

      const [created] = await tx
        .insert(submissions)
        .values({
          missionId: parsed.data.missionId,
          studentId: student.id,
          attemptNumber: (maxNum?.maxAttempt ?? 0) + 1,
          textAnswer: parsed.data.textAnswer,
          status: "submitted",
        })
        .returning({ id: submissions.id });

      if (!created) return { ok: false, error: "unknown" };

      if (uniqueMediaIds.length > 0) {
        const attached = await tx
          .update(submissionMedia)
          .set({ submissionId: created.id })
          .where(
            and(
              inArray(submissionMedia.id, uniqueMediaIds),
              eq(submissionMedia.studentId, student.id),
              eq(submissionMedia.missionId, parsed.data.missionId),
              isNull(submissionMedia.submissionId),
            ),
          )
          .returning({ id: submissionMedia.id });

        if (attached.length !== uniqueMediaIds.length) {
          throw new Error("MEDIA_ATTACH_CONFLICT");
        }
      }

      return { ok: true, submissionId: created.id };
    });

    if (res.ok) {
      revalidatePath(`/student/missions/${parsed.data.missionId}`);
      revalidatePath("/teacher");
    }
    return res;
  } catch (error) {
    console.error("submitMissionWork failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const reviewSchema = z.object({
  submissionId: z.uuid(),
  decision: z.enum(["approve", "revision_requested"]),
  marks: z.coerce.number().int().min(0).max(100).nullable().optional(),
  feedback: z.string().trim().max(2000).optional().default(""),
  deleteVideoAfterApproval: z.boolean().optional().default(true),
});

export type ReviewSubmissionResult =
  | { ok: true; xpAwarded: number; nextMissionUnlocked: boolean; deletedVideoCount: number }
  | {
      ok: false;
      error:
        | "invalidInput"
        | "notFound"
        | "forbidden"
        | "alreadyReviewed"
        | "feedbackRequired"
        | "unknown";
    };

/**
 * Atomic teacher approval / request-changes transaction (docs/08 §6.6).
 * - Double-click safe (`status === "submitted"` + `xp_events` ON CONFLICT DO NOTHING).
 * - Awards XP once per mission (D1), unlocks next published chapter, inserts notifications,
 *   auto-deletes approved videos from Supabase Storage (1 GB free-tier tactic), and writes `audit_log`.
 */
export async function reviewSubmission(input: {
  submissionId: string;
  decision: "approve" | "revision_requested";
  marks?: number | null;
  feedback?: string;
  deleteVideoAfterApproval?: boolean;
}): Promise<ReviewSubmissionResult> {
  const actor = await requireRole("teacher", "admin");
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  if (parsed.data.decision === "revision_requested" && !parsed.data.feedback.trim()) {
    return { ok: false, error: "feedbackRequired" };
  }

  try {
    let revalMissionId: string | null = null;
    const revalBatchIds: string[] = [];

    const result = await getDb().transaction(async (tx): Promise<ReviewSubmissionResult> => {
      const [sub] = await tx
        .select()
        .from(submissions)
        .where(eq(submissions.id, parsed.data.submissionId))
        .limit(1);
      if (!sub) return { ok: false, error: "notFound" };

      const [mission] = await tx
        .select()
        .from(missions)
        .where(eq(missions.id, sub.missionId))
        .limit(1);
      if (!mission) return { ok: false, error: "notFound" };
      revalMissionId = mission.id;

      // Verify teacher owns an active batch of this course containing this student
      if (actor.role === "teacher") {
        const [owned] = await tx
          .select({ id: batches.id })
          .from(enrollments)
          .innerJoin(batches, eq(enrollments.batchId, batches.id))
          .where(
            and(
              eq(enrollments.studentId, sub.studentId),
              eq(batches.courseId, mission.courseId),
              eq(batches.teacherId, actor.id),
              isNull(enrollments.removedAt),
            ),
          )
          .limit(1);
        if (!owned) return { ok: false, error: "forbidden" };
      }

      if (sub.status !== "submitted") {
        return { ok: false, error: "alreadyReviewed" };
      }

      const now = new Date();
      const feedbackText = parsed.data.feedback.trim() || null;

      if (parsed.data.decision === "revision_requested") {
        const updatedRev = await tx
          .update(submissions)
          .set({
            status: "revision_requested",
            feedback: feedbackText,
            reviewedBy: actor.id,
            reviewedAt: now,
          })
          .where(and(eq(submissions.id, sub.id), eq(submissions.status, "submitted")))
          .returning({ id: submissions.id });

        if (updatedRev.length === 0) {
          return { ok: false, error: "alreadyReviewed" };
        }

        await tx.insert(notifications).values({
          userId: sub.studentId,
          type: "revision_requested",
          data: {
            missionId: mission.id,
            missionTitleEn: mission.titleEn,
            missionTitleBn: mission.titleBn,
          },
        });

        await writeAudit(tx, {
          actorId: actor.id,
          action: "submission.request_revision",
          entityType: "submission",
          entityId: sub.id,
          metadata: { missionId: mission.id, studentId: sub.studentId },
        });

        return { ok: true, xpAwarded: 0, nextMissionUnlocked: false, deletedVideoCount: 0 };
      }

      // --- APPROVE FLOW ---
      const marksVal = parsed.data.marks ?? null;

      const updatedApprove = await tx
        .update(submissions)
        .set({
          status: "approved",
          marks: marksVal,
          feedback: feedbackText,
          reviewedBy: actor.id,
          reviewedAt: now,
        })
        .where(and(eq(submissions.id, sub.id), eq(submissions.status, "submitted")))
        .returning({ id: submissions.id });

      if (updatedApprove.length === 0) {
        return { ok: false, error: "alreadyReviewed" };
      }

      await tx
        .insert(studentMissionState)
        .values({
          studentId: sub.studentId,
          missionId: mission.id,
          status: "completed",
          unlockedAt: now,
          completedAt: now,
          approvedBy: actor.id,
        })
        .onConflictDoUpdate({
          target: [studentMissionState.studentId, studentMissionState.missionId],
          set: {
            status: "completed",
            completedAt: now,
            approvedBy: actor.id,
          },
        });

      // D1: Award XP at most once per mission approval
      let xpAwarded = 0;
      if (mission.xpReward > 0) {
        const insertedXp = await tx
          .insert(xpEvents)
          .values({
            studentId: sub.studentId,
            amount: mission.xpReward,
            reason: "mission_approved",
            refId: mission.id,
            awardedBy: actor.id,
          })
          .onConflictDoNothing({
            target: [xpEvents.studentId, xpEvents.reason, xpEvents.refId],
          })
          .returning({ id: xpEvents.id });

        if (insertedXp.length > 0) {
          xpAwarded = mission.xpReward;
          await tx
            .update(users)
            .set({
              xp: sql`${users.xp} + ${mission.xpReward}`,
              updatedAt: now,
            })
            .where(eq(users.id, sub.studentId));
        }
      }

      // v2.1: Award learning-earned coins once per approved mission (rate from /admin/settings)
      const economySettings = await getEconomySettings(tx);
      if (economySettings.missionApprovedCoins > 0) {
        const insertedCoins = await tx
          .insert(coinEvents)
          .values({
            studentId: sub.studentId,
            amount: economySettings.missionApprovedCoins,
            reason: "mission_approved",
            refId: mission.id,
            awardedBy: actor.id,
          })
          .onConflictDoNothing()
          .returning({ id: coinEvents.id });

        if (insertedCoins.length > 0) {
          await tx
            .update(users)
            .set({
              coins: sql`${users.coins} + ${economySettings.missionApprovedCoins}`,
              updatedAt: now,
            })
            .where(eq(users.id, sub.studentId));
        }
      }

      // Optional mission badge (idempotent)
      if (mission.badgeId) {
        const insertedBadge = await tx
          .insert(studentBadges)
          .values({
            studentId: sub.studentId,
            badgeId: mission.badgeId,
            awardedBy: actor.id,
          })
          .onConflictDoNothing({
            target: [studentBadges.studentId, studentBadges.badgeId],
          })
          .returning({ id: studentBadges.id });

        if (insertedBadge.length > 0) {
          const [badge] = await tx
            .select({ titleEn: badges.titleEn, titleBn: badges.titleBn })
            .from(badges)
            .where(eq(badges.id, mission.badgeId))
            .limit(1);

          await tx.insert(notifications).values({
            userId: sub.studentId,
            type: "badge_awarded",
            data: {
              badgeId: mission.badgeId,
              badgeTitleEn: badge?.titleEn ?? "",
              badgeTitleBn: badge?.titleBn ?? "",
            },
          });
        }
      }

      // Evaluate milestone badges (first_steps, rising_builder, circuit_master, course_champion)
      await evaluateAndAwardMilestoneBadges(tx, {
        studentId: sub.studentId,
        courseId: mission.courseId,
        actorId: actor.id,
      });

      // v2.2: issue a course certificate once every published mission is completed
      // (idempotent; runs atomically inside the approval transaction).
      await issueCourseCertificateIfEligible(tx, {
        studentId: sub.studentId,
        courseId: mission.courseId,
        actorId: actor.id,
      });

      // v2.2: keep class team goals in sync for every active batch of this student
      // in the approved mission's course (completed_at is set once, never cleared).
      const activeGoalBatches = await tx
        .select({ batchId: enrollments.batchId })
        .from(enrollments)
        .innerJoin(batches, eq(batches.id, enrollments.batchId))
        .where(
          and(
            eq(enrollments.studentId, sub.studentId),
            eq(batches.courseId, mission.courseId),
            isNull(enrollments.removedAt),
          ),
        );
      for (const row of activeGoalBatches) {
        await syncTeamGoalsForBatch(tx, row.batchId, now);
        revalBatchIds.push(row.batchId);
      }

      // Unlock next published mission in this course (never downgrade an already available/completed one)
      let nextMissionUnlocked = false;
      const [nextMission] = await tx
        .select({ id: missions.id, titleEn: missions.titleEn, titleBn: missions.titleBn })
        .from(missions)
        .where(
          and(
            eq(missions.courseId, mission.courseId),
            eq(missions.status, "published"),
            gt(missions.position, mission.position),
          ),
        )
        .orderBy(asc(missions.position))
        .limit(1);

      if (nextMission) {
        const [existingNext] = await tx
          .select({ id: studentMissionState.id, status: studentMissionState.status })
          .from(studentMissionState)
          .where(
            and(
              eq(studentMissionState.studentId, sub.studentId),
              eq(studentMissionState.missionId, nextMission.id),
            ),
          )
          .limit(1);

        if (!existingNext) {
          await tx.insert(studentMissionState).values({
            studentId: sub.studentId,
            missionId: nextMission.id,
            status: "available",
            unlockedAt: now,
          });
          nextMissionUnlocked = true;
        } else if (existingNext.status === "locked") {
          await tx
            .update(studentMissionState)
            .set({ status: "available", unlockedAt: now })
            .where(eq(studentMissionState.id, existingNext.id));
          nextMissionUnlocked = true;
        }

        if (nextMissionUnlocked) {
          await tx.insert(notifications).values({
            userId: sub.studentId,
            type: "mission_unlocked",
            data: {
              missionId: nextMission.id,
              missionTitleEn: nextMission.titleEn,
              missionTitleBn: nextMission.titleBn,
            },
          });
        }
      }

      await tx.insert(notifications).values({
        userId: sub.studentId,
        type: "submission_approved",
        data: {
          missionId: mission.id,
          missionTitleEn: mission.titleEn,
          missionTitleBn: mission.titleBn,
          xpAwarded: String(xpAwarded),
        },
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "submission.approve",
        entityType: "submission",
        entityId: sub.id,
        metadata: {
          missionId: mission.id,
          studentId: sub.studentId,
          marks: marksVal,
          xpAwarded,
          nextMissionUnlocked,
        },
      });

      return { ok: true, xpAwarded, nextMissionUnlocked, deletedVideoCount: 0 };
    });

    // Post-approval storage cleanup: auto-delete video files from Supabase Storage
    // to keep the 1 GB free bucket open for 50+ concurrent students.
    let deletedVideoCount = 0;
    if (
      result.ok &&
      parsed.data.decision === "approve" &&
      parsed.data.deleteVideoAfterApproval
    ) {
      const db = getDb();
      const videosToPurge = await db
        .select({
          id: submissionMedia.id,
          studentId: submissionMedia.studentId,
          mimeType: submissionMedia.mimeType,
        })
        .from(submissionMedia)
        .where(
          and(
            eq(submissionMedia.submissionId, parsed.data.submissionId),
            eq(submissionMedia.kind, "video"),
            isNull(submissionMedia.storageDeletedAt),
          ),
        );

      const purgedAt = new Date();
      for (const vid of videosToPurge) {
        try {
          await deleteStoredMediaObject(vid.studentId, vid.id, vid.mimeType);
          await db
            .update(submissionMedia)
            .set({ storageDeletedAt: purgedAt })
            .where(eq(submissionMedia.id, vid.id));
          deletedVideoCount += 1;
        } catch (purgeErr) {
          console.error(`Failed to auto-delete video ${vid.id}:`, purgeErr);
        }
      }
    }

    if (result.ok) {
      revalidatePath("/teacher");
      revalidatePath(`/teacher/submissions/${parsed.data.submissionId}`);
      revalidatePath("/student");
      revalidatePath("/student/notifications");
      revalidatePath("/student/certificates");
      revalidatePath("/student/community");
      if (revalMissionId) revalidatePath(`/student/missions/${revalMissionId}`);
      for (const batchId of new Set(revalBatchIds)) {
        revalidatePath(`/teacher/batches/${batchId}/goals`);
      }
      return { ...result, deletedVideoCount };
    }
    return result;
  } catch (error) {
    console.error("reviewSubmission failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const manualUnlockSchema = z.object({
  studentId: z.uuid(),
  missionId: z.uuid(),
});

export type ManualUnlockResult =
  | { ok: true }
  | { ok: false; error: "invalidInput" | "notFound" | "forbidden" | "alreadyUnlocked" | "unknown" };

/**
 * Manual teacher/admin unlock override (docs/08 §6.6).
 * Never awards XP and never marks completed; always audited.
 */
export async function manualUnlockMission(input: {
  studentId: string;
  missionId: string;
}): Promise<ManualUnlockResult> {
  const actor = await requireRole("teacher", "admin");
  const parsed = manualUnlockSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    const result = await getDb().transaction(async (tx): Promise<ManualUnlockResult> => {
      const [mission] = await tx
        .select()
        .from(missions)
        .where(and(eq(missions.id, parsed.data.missionId), eq(missions.status, "published")))
        .limit(1);
      if (!mission) return { ok: false, error: "notFound" };

      const [targetStudent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, parsed.data.studentId), eq(users.role, "student")))
        .limit(1);
      if (!targetStudent) return { ok: false, error: "notFound" };

      if (actor.role === "teacher") {
        const [owned] = await tx
          .select({ id: batches.id })
          .from(enrollments)
          .innerJoin(batches, eq(enrollments.batchId, batches.id))
          .where(
            and(
              eq(enrollments.studentId, parsed.data.studentId),
              eq(batches.courseId, mission.courseId),
              eq(batches.teacherId, actor.id),
              isNull(enrollments.removedAt),
            ),
          )
          .limit(1);
        if (!owned) return { ok: false, error: "forbidden" };
      }

      const [existing] = await tx
        .select()
        .from(studentMissionState)
        .where(
          and(
            eq(studentMissionState.studentId, parsed.data.studentId),
            eq(studentMissionState.missionId, mission.id),
          ),
        )
        .limit(1);

      if (existing && existing.status !== "locked") {
        return { ok: false, error: "alreadyUnlocked" };
      }

      const now = new Date();
      if (!existing) {
        await tx.insert(studentMissionState).values({
          studentId: parsed.data.studentId,
          missionId: mission.id,
          status: "available",
          unlockedAt: now,
          unlockedBy: actor.id,
        });
      } else {
        await tx
          .update(studentMissionState)
          .set({ status: "available", unlockedAt: now, unlockedBy: actor.id })
          .where(eq(studentMissionState.id, existing.id));
      }

      await tx.insert(notifications).values({
        userId: parsed.data.studentId,
        type: "mission_unlocked",
        data: {
          missionId: mission.id,
          missionTitleEn: mission.titleEn,
          missionTitleBn: mission.titleBn,
        },
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.manual_unlock",
        entityType: "student_mission_state",
        entityId: `${parsed.data.studentId}:${mission.id}`,
        metadata: { studentId: parsed.data.studentId, missionId: mission.id },
      });

      return { ok: true };
    });

    if (result.ok) {
      revalidatePath("/teacher");
      revalidatePath("/student");
      revalidatePath(`/student/missions/${parsed.data.missionId}`);
    }
    return result;
  } catch (error) {
    console.error("manualUnlockMission failed:", error);
    return { ok: false, error: "unknown" };
  }
}

/**
 * Records that a teacher or admin downloaded a local backup copy of student media.
 */
export async function markMediaBackedUp(
  mediaId: string,
): Promise<{ ok: true } | { ok: false; error: "invalidInput" | "notFound" | "forbidden" | "unknown" }> {
  const actor = await requireRole("teacher", "admin");
  if (!z.uuid().safeParse(mediaId).success) {
    return { ok: false, error: "invalidInput" };
  }

  try {
    const db = getDb();
    const [media] = await db
      .select({
        id: submissionMedia.id,
        studentId: submissionMedia.studentId,
        missionId: submissionMedia.missionId,
        submissionId: submissionMedia.submissionId,
      })
      .from(submissionMedia)
      .where(eq(submissionMedia.id, mediaId))
      .limit(1);
    if (!media) return { ok: false, error: "notFound" };

    if (actor.role === "teacher") {
      const [owned] = await db
        .select({ id: batches.id })
        .from(missions)
        .innerJoin(batches, eq(batches.courseId, missions.courseId))
        .innerJoin(enrollments, eq(enrollments.batchId, batches.id))
        .where(
          and(
            eq(missions.id, media.missionId),
            eq(enrollments.studentId, media.studentId),
            eq(batches.teacherId, actor.id),
            isNull(enrollments.removedAt),
          ),
        )
        .limit(1);
      if (!owned) return { ok: false, error: "forbidden" };
    }

    await db
      .update(submissionMedia)
      .set({ backedUpAt: new Date() })
      .where(eq(submissionMedia.id, media.id));

    if (media.submissionId) {
      revalidatePath(`/teacher/submissions/${media.submissionId}`);
    }
    return { ok: true };
  } catch (error) {
    console.error("markMediaBackedUp failed:", error);
    return { ok: false, error: "unknown" };
  }
}

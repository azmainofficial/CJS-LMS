"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { miniActivities, miniActivityAttempts, missions } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { hasStudentMissionAccess, requireRole, requireTeacherCourse } from "@/lib/dal";
import {
  gradeLabelPicture,
  gradeMatching,
  gradeSequencing,
  labelPictureActivityPayloadSchema,
  labelPictureAnswerSchema,
  matchingActivityPayloadSchema,
  matchingAnswerSchema,
  miniActivityKindSchema,
  parseMiniActivityPayload,
  sequencingActivityPayloadSchema,
  sequencingAnswerSchema,
  type MiniActivityGradeResult,
  type MiniActivityKind,
} from "@/lib/mini-activities";
import { isUuid } from "@/lib/uuid";

/**
 * v2.2 Interactive Mini-Activities server actions (docs/11).
 * - Teacher/Admin authoring: one activity per mission (`mini_activities_mission_uq`)
 *   via upsert, audited (`mini_activity.save`, `mini_activity.delete`).
 * - Students grade server-side only; the action never returns the answer key.
 */

function revalidateMiniActivityPaths(courseId: string, missionId: string) {
  revalidatePath(`/teacher/courses/${courseId}/missions/${missionId}/edit`);
  revalidatePath(`/student/missions/${missionId}`);
}

const saveMiniActivityInputSchema = z.object({
  missionId: z.uuid(),
  kind: miniActivityKindSchema,
  titleEn: z.string().trim().min(1).max(160),
  titleBn: z.string().trim().min(1).max(160),
  payload: z.unknown(),
});

export type SaveMiniActivityError = "invalidInput" | "forbidden" | "notFound" | "unknown";
export type SaveMiniActivityResult =
  | { ok: true; id: string }
  | { ok: false; error: SaveMiniActivityError };

/**
 * Creates or updates the single mini-activity for a mission.
 * RBAC: `requireTeacherCourse(mission.courseId)` (admin allowed).
 * Must be the caller's own `kind` + payload schema; stored payload is normalized.
 */
export async function saveMissionMiniActivity(input: {
  missionId: string;
  kind: MiniActivityKind;
  titleEn: string;
  titleBn: string;
  payload: unknown;
}): Promise<SaveMiniActivityResult> {
  const parsed = saveMiniActivityInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const payloadResult = parseMiniActivityPayload(parsed.data.kind, parsed.data.payload);
  if (!payloadResult.success) return { ok: false, error: "invalidInput" };

  await requireRole("teacher", "admin");

  const db = getDb();
  const [mission] = await db
    .select({ id: missions.id, courseId: missions.courseId })
    .from(missions)
    .where(eq(missions.id, parsed.data.missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "notFound" };

  const actor = await requireTeacherCourse(mission.courseId);
  const storedPayload: Record<string, unknown> = { ...payloadResult.data };
  const now = new Date();

  try {
    const savedId = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(miniActivities)
        .values({
          missionId: mission.id,
          kind: payloadResult.kind,
          titleEn: parsed.data.titleEn,
          titleBn: parsed.data.titleBn,
          payload: storedPayload,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: miniActivities.missionId,
          set: {
            kind: payloadResult.kind,
            titleEn: parsed.data.titleEn,
            titleBn: parsed.data.titleBn,
            payload: storedPayload,
            updatedAt: now,
          },
        })
        .returning({ id: miniActivities.id });

      if (!row) throw new Error("Mini-activity upsert returned no row");

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mini_activity.save",
        entityType: "mini_activity",
        entityId: row.id,
        metadata: {
          missionId: mission.id,
          courseId: mission.courseId,
          kind: payloadResult.kind,
        },
      });

      return row.id;
    });

    revalidateMiniActivityPaths(mission.courseId, mission.id);
    return { ok: true, id: savedId };
  } catch (error) {
    console.error("saveMissionMiniActivity failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export type DeleteMiniActivityError = "invalidInput" | "forbidden" | "notFound" | "unknown";
export type DeleteMiniActivityResult =
  | { ok: true }
  | { ok: false; error: DeleteMiniActivityError };

/** Removes a mission's mini-activity (attempts cascade). Teacher/Admin only. */
export async function deleteMissionMiniActivity(
  activityId: string,
): Promise<DeleteMiniActivityResult> {
  if (!isUuid(activityId)) return { ok: false, error: "invalidInput" };

  await requireRole("teacher", "admin");

  const db = getDb();
  const [activity] = await db
    .select({
      id: miniActivities.id,
      missionId: miniActivities.missionId,
      kind: miniActivities.kind,
    })
    .from(miniActivities)
    .where(eq(miniActivities.id, activityId))
    .limit(1);
  if (!activity) return { ok: false, error: "notFound" };

  const [mission] = await db
    .select({ id: missions.id, courseId: missions.courseId })
    .from(missions)
    .where(eq(missions.id, activity.missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "notFound" };

  const actor = await requireTeacherCourse(mission.courseId);

  try {
    await db.transaction(async (tx) => {
      await tx.delete(miniActivities).where(eq(miniActivities.id, activity.id));
      await writeAudit(tx, {
        actorId: actor.id,
        action: "mini_activity.delete",
        entityType: "mini_activity",
        entityId: activity.id,
        metadata: {
          missionId: mission.id,
          courseId: mission.courseId,
          kind: activity.kind,
        },
      });
    });

    revalidateMiniActivityPaths(mission.courseId, mission.id);
    return { ok: true };
  } catch (error) {
    console.error("deleteMissionMiniActivity failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const submitMiniActivitySchema = z.object({
  activityId: z.uuid(),
  answer: z.unknown(),
});

export type SubmitMiniActivityError = "invalidInput" | "notFound" | "forbidden" | "unknown";
export type SubmitMiniActivityResult =
  | {
      ok: true;
      /** Whether THIS attempt was fully correct. Persisted mastery is sticky. */
      passed: boolean;
      correctCount: number;
      total: number;
      attemptsCount: number;
    }
  | { ok: false; error: SubmitMiniActivityError };

type GradeAttemptOutcome =
  | { ok: true; result: MiniActivityGradeResult }
  | { ok: false; error: "invalidInput" | "unknown" };

/** Validates the stored payload + submitted answer for the activity kind, then grades. */
function gradeAttempt(
  kind: MiniActivityKind,
  payload: unknown,
  answer: unknown,
): GradeAttemptOutcome {
  switch (kind) {
    case "matching": {
      const parsedPayload = matchingActivityPayloadSchema.safeParse(payload);
      if (!parsedPayload.success) return { ok: false, error: "unknown" };
      const parsedAnswer = matchingAnswerSchema.safeParse(answer);
      if (!parsedAnswer.success) return { ok: false, error: "invalidInput" };
      return { ok: true, result: gradeMatching(parsedPayload.data, parsedAnswer.data) };
    }
    case "sequencing": {
      const parsedPayload = sequencingActivityPayloadSchema.safeParse(payload);
      if (!parsedPayload.success) return { ok: false, error: "unknown" };
      const parsedAnswer = sequencingAnswerSchema.safeParse(answer);
      if (!parsedAnswer.success) return { ok: false, error: "invalidInput" };
      return { ok: true, result: gradeSequencing(parsedPayload.data, parsedAnswer.data) };
    }
    case "label_picture": {
      const parsedPayload = labelPictureActivityPayloadSchema.safeParse(payload);
      if (!parsedPayload.success) return { ok: false, error: "unknown" };
      const parsedAnswer = labelPictureAnswerSchema.safeParse(answer);
      if (!parsedAnswer.success) return { ok: false, error: "invalidInput" };
      return { ok: true, result: gradeLabelPicture(parsedPayload.data, parsedAnswer.data) };
    }
    default:
      return { ok: false, error: "unknown" };
  }
}

/**
 * Grades a student's mini-activity attempt server-side and upserts the attempt
 * row on `(activity_id, student_id)`:
 *  - `attemptsCount` increments on every submission (starts at 1)
 *  - `passed` is sticky (`existing.passed OR thisAttempt.passed`)
 *  - `completedAt` is set once, on the first passing attempt
 *
 * RBAC: `requireRole("student")` + `hasStudentMissionAccess(student, mission)`.
 * Returned data never contains the answer key.
 */
export async function submitMiniActivityAttempt(input: {
  activityId: string;
  answer: unknown;
}): Promise<SubmitMiniActivityResult> {
  const student = await requireRole("student");
  const parsedInput = submitMiniActivitySchema.safeParse(input);
  if (!parsedInput.success) return { ok: false, error: "invalidInput" };

  try {
    const db = getDb();

    const [activity] = await db
      .select({
        id: miniActivities.id,
        missionId: miniActivities.missionId,
        kind: miniActivities.kind,
        payload: miniActivities.payload,
      })
      .from(miniActivities)
      .where(eq(miniActivities.id, parsedInput.data.activityId))
      .limit(1);
    if (!activity) return { ok: false, error: "notFound" };

    const canAccess = await hasStudentMissionAccess(student.id, activity.missionId);
    if (!canAccess) return { ok: false, error: "forbidden" };

    const graded = gradeAttempt(activity.kind, activity.payload, parsedInput.data.answer);
    if (!graded.ok) return { ok: false, error: graded.error };

    const now = new Date();
    const [row] = await db
      .insert(miniActivityAttempts)
      .values({
        activityId: activity.id,
        studentId: student.id,
        passed: graded.result.passed,
        attemptsCount: 1,
        completedAt: graded.result.passed ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [miniActivityAttempts.activityId, miniActivityAttempts.studentId],
        set: {
          passed: sql`${miniActivityAttempts.passed} OR excluded.passed`,
          attemptsCount: sql`${miniActivityAttempts.attemptsCount} + 1`,
          completedAt: sql`COALESCE(${miniActivityAttempts.completedAt}, CASE WHEN excluded.passed THEN ${now} ELSE NULL END)`,
          updatedAt: now,
        },
      })
      .returning({
        passed: miniActivityAttempts.passed,
        attemptsCount: miniActivityAttempts.attemptsCount,
      });
    if (!row) return { ok: false, error: "unknown" };

    revalidatePath(`/student/missions/${activity.missionId}`);

    return {
      ok: true,
      passed: graded.result.passed,
      correctCount: graded.result.correctCount,
      total: graded.result.total,
      attemptsCount: row.attemptsCount,
    };
  } catch (error) {
    console.error("submitMiniActivityAttempt failed:", error);
    return { ok: false, error: "unknown" };
  }
}

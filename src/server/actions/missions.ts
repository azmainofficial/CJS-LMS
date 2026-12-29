"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, inArray, max } from "drizzle-orm";
import { getDb } from "@/db";
import {
  badges,
  courses,
  missions,
  pausePoints,
  quizQuestions,
  quizzes,
  theoryVideos,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireRole, requireTeacherCourse } from "@/lib/dal";
import { planItemSync } from "@/lib/mission-diff";
import { seedMissionStateForPublishedMission } from "@/lib/missions";
import { isUuid } from "@/lib/uuid";
import {
  getPublishIssues,
  missionCreateDraftSchema,
  missionStep1Schema,
  missionStep2Schema,
  missionStep3Schema,
  missionStep4Schema,
  missionStep5Schema,
  type PublishIssueCode,
} from "@/lib/validation/mission";
import { extractYouTubeVideoId } from "@/lib/youtube";

export type MissionActionErrorCode =
  | "invalidInput"
  | "courseNotFound"
  | "missionNotFound"
  | "invalidYoutubeUrl"
  | "pauseTimestampOutOfRange"
  | "badgeNotFound"
  | "incompleteMission"
  | "cannotDeletePublished"
  | "publishedInvariantViolation"
  | "unknown";

export type MissionActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: MissionActionErrorCode; publishIssues?: PublishIssueCode[] };

function revalidateMissionPaths(courseId: string, missionId?: string) {
  revalidatePath(`/teacher/courses/${courseId}/missions`);
  revalidatePath("/teacher");
  if (missionId) {
    revalidatePath(`/teacher/courses/${courseId}/missions/${missionId}/edit`);
    revalidatePath(`/teacher/courses/${courseId}/missions/${missionId}/preview`);
  }
}

export async function createDraft(input: {
  courseId: string;
  titleEn: string;
  titleBn: string;
}): Promise<MissionActionResult<{ missionId: string }>> {
  const parsed = missionCreateDraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherCourse(parsed.data.courseId);

  try {
    const res = await getDb().transaction(async (tx): Promise<MissionActionResult<{ missionId: string }>> => {
      const [course] = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.id, parsed.data.courseId))
        .limit(1);
      if (!course) return { ok: false, error: "courseNotFound" };

      const [maxPos] = await tx
        .select({ maxPosition: max(missions.position) })
        .from(missions)
        .where(eq(missions.courseId, course.id));

      const nextPosition = (maxPos?.maxPosition ?? 0) + 1;

      const [created] = await tx
        .insert(missions)
        .values({
          courseId: course.id,
          position: nextPosition,
          status: "draft",
          titleEn: parsed.data.titleEn,
          titleBn: parsed.data.titleBn,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .returning({ id: missions.id });

      if (!created) return { ok: false, error: "unknown" };

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.create_draft",
        entityType: "mission",
        entityId: created.id,
        metadata: { courseId: course.id, position: nextPosition, titleEn: parsed.data.titleEn },
      });

      return { ok: true, data: { missionId: created.id } };
    });

    if (res.ok) revalidateMissionPaths(parsed.data.courseId, res.data.missionId);
    return res;
  } catch (error) {
    console.error("createDraft failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export type MissionStepKey = "story" | "task" | "video" | "quiz" | "rewards";

export async function saveMissionStep(
  missionId: string,
  step: MissionStepKey,
  payload: unknown,
): Promise<MissionActionResult<{ savedAt: string; itemIds?: string[] }>> {
  await requireRole("teacher", "admin");
  if (!isUuid(missionId)) return { ok: false, error: "missionNotFound" };

  const db = getDb();
  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "missionNotFound" };

  const actor = await requireTeacherCourse(mission.courseId);
  const now = new Date();
  let savedItemIds: string[] | undefined;

  try {
    if (step === "story") {
      const parsed = missionStep1Schema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "invalidInput" };

      if (
        mission.status === "published" &&
        (!parsed.data.storyIntroEn.trim() || !parsed.data.storyIntroBn.trim())
      ) {
        return { ok: false, error: "publishedInvariantViolation" };
      }

      await db
        .update(missions)
        .set({
          titleEn: parsed.data.titleEn,
          titleBn: parsed.data.titleBn,
          storyIntroEn: parsed.data.storyIntroEn,
          storyIntroBn: parsed.data.storyIntroBn,
          storyOutroEn: parsed.data.storyOutroEn,
          storyOutroBn: parsed.data.storyOutroBn,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .where(eq(missions.id, mission.id));
    } else if (step === "task") {
      const parsed = missionStep2Schema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "invalidInput" };

      if (
        mission.status === "published" &&
        (!parsed.data.physicalTaskEn.trim() || !parsed.data.physicalTaskBn.trim())
      ) {
        return { ok: false, error: "publishedInvariantViolation" };
      }

      await db
        .update(missions)
        .set({
          physicalTaskEn: parsed.data.physicalTaskEn,
          physicalTaskBn: parsed.data.physicalTaskBn,
          keyTakeawayEn: parsed.data.keyTakeawayEn,
          keyTakeawayBn: parsed.data.keyTakeawayBn,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .where(eq(missions.id, mission.id));
    } else if (step === "video") {
      const parsed = missionStep3Schema.safeParse(payload);
      if (!parsed.success) {
        const firstMsg = parsed.error.issues[0]?.message;
        if (firstMsg === "invalidYoutubeUrl") return { ok: false, error: "invalidYoutubeUrl" };
        if (firstMsg === "pauseTimestampOutOfRange") {
          return { ok: false, error: "pauseTimestampOutOfRange" };
        }
        return { ok: false, error: "invalidInput" };
      }

      const youtubeVideoId = extractYouTubeVideoId(parsed.data.youtubeUrl);
      if (!youtubeVideoId) return { ok: false, error: "invalidYoutubeUrl" };

      const sortedPausePoints = [...parsed.data.pausePoints].sort(
        (a, b) => a.timestampSeconds - b.timestampSeconds,
      );

      await db.transaction(async (tx) => {
        const [video] = await tx
          .insert(theoryVideos)
          .values({
            missionId: mission.id,
            youtubeVideoId,
            durationSeconds: parsed.data.durationSeconds,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: theoryVideos.missionId,
            set: {
              youtubeVideoId,
              durationSeconds: parsed.data.durationSeconds,
              updatedAt: now,
            },
          })
          .returning({ id: theoryVideos.id });

        if (!video) throw new Error("Failed to upsert theory_videos");

        const existingRows = await tx
          .select({ id: pausePoints.id })
          .from(pausePoints)
          .where(eq(pausePoints.videoId, video.id));

        const plan = planItemSync(
          existingRows.map((row) => row.id),
          sortedPausePoints,
        );

        // Delete only explicitly removed pause points so retained IDs keep their
        // `pause_point_answers` progress intact.
        if (plan.toDeleteIds.length > 0) {
          await tx
            .delete(pausePoints)
            .where(
              and(
                eq(pausePoints.videoId, video.id),
                inArray(pausePoints.id, plan.toDeleteIds),
              ),
            );
        }

        // Phase 1: park retained rows at non-conflicting temporary positions to avoid
        // UNIQUE(video_id, position) violations during reorders or earlier inserts.
        for (let i = 0; i < plan.toUpdate.length; i += 1) {
          const entry = plan.toUpdate[i];
          await tx
            .update(pausePoints)
            .set({ position: 1000 + i })
            .where(and(eq(pausePoints.id, entry.id), eq(pausePoints.videoId, video.id)));
        }

        // Phase 2: write final positions & fields for retained rows in place.
        const idByPosition = new Map<number, string>();
        for (const entry of plan.toUpdate) {
          await tx
            .update(pausePoints)
            .set({
              position: entry.position,
              timestampSeconds: entry.item.timestampSeconds,
              promptEn: entry.item.promptEn,
              promptBn: entry.item.promptBn,
              options: entry.item.options,
              correctIndex: entry.item.correctIndex,
              explanationEn: entry.item.explanationEn || null,
              explanationBn: entry.item.explanationBn || null,
            })
            .where(and(eq(pausePoints.id, entry.id), eq(pausePoints.videoId, video.id)));
          idByPosition.set(entry.position, entry.id);
        }

        // Phase 3: insert only newly added pause points.
        if (plan.toInsert.length > 0) {
          const inserted = await tx
            .insert(pausePoints)
            .values(
              plan.toInsert.map((entry) => ({
                videoId: video.id,
                position: entry.position,
                timestampSeconds: entry.item.timestampSeconds,
                promptEn: entry.item.promptEn,
                promptBn: entry.item.promptBn,
                options: entry.item.options,
                correctIndex: entry.item.correctIndex,
                explanationEn: entry.item.explanationEn || null,
                explanationBn: entry.item.explanationBn || null,
              })),
            )
            .returning({ id: pausePoints.id, position: pausePoints.position });
          for (const row of inserted) {
            idByPosition.set(row.position, row.id);
          }
        }

        savedItemIds = sortedPausePoints.map((_, idx) => idByPosition.get(idx) ?? "");

        await tx
          .update(missions)
          .set({ updatedBy: actor.id, updatedAt: now })
          .where(eq(missions.id, mission.id));
      });
    } else if (step === "quiz") {
      const parsed = missionStep4Schema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "invalidInput" };

      if (mission.status === "published" && parsed.data.questions.length < 1) {
        return { ok: false, error: "publishedInvariantViolation" };
      }

      await db.transaction(async (tx) => {
        const [quiz] = await tx
          .insert(quizzes)
          .values({
            missionId: mission.id,
            passPercent: parsed.data.passPercent,
            shuffleQuestions: parsed.data.shuffleQuestions,
            shuffleOptions: parsed.data.shuffleOptions,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: quizzes.missionId,
            set: {
              passPercent: parsed.data.passPercent,
              shuffleQuestions: parsed.data.shuffleQuestions,
              shuffleOptions: parsed.data.shuffleOptions,
              updatedAt: now,
            },
          })
          .returning({ id: quizzes.id });

        if (!quiz) throw new Error("Failed to upsert quizzes");

        const existingRows = await tx
          .select({ id: quizQuestions.id })
          .from(quizQuestions)
          .where(eq(quizQuestions.quizId, quiz.id));

        const plan = planItemSync(
          existingRows.map((row) => row.id),
          parsed.data.questions,
        );

        // Delete only explicitly removed questions so in-progress quiz attempts keep
        // valid references to retained question UUIDs.
        if (plan.toDeleteIds.length > 0) {
          await tx
            .delete(quizQuestions)
            .where(
              and(
                eq(quizQuestions.quizId, quiz.id),
                inArray(quizQuestions.id, plan.toDeleteIds),
              ),
            );
        }

        for (let i = 0; i < plan.toUpdate.length; i += 1) {
          const entry = plan.toUpdate[i];
          await tx
            .update(quizQuestions)
            .set({ position: 1000 + i })
            .where(and(eq(quizQuestions.id, entry.id), eq(quizQuestions.quizId, quiz.id)));
        }

        const idByPosition = new Map<number, string>();
        for (const entry of plan.toUpdate) {
          await tx
            .update(quizQuestions)
            .set({
              position: entry.position,
              promptEn: entry.item.promptEn,
              promptBn: entry.item.promptBn,
              options: entry.item.options,
              correctIndex: entry.item.correctIndex,
              hintEn: entry.item.hintEn,
              hintBn: entry.item.hintBn,
            })
            .where(and(eq(quizQuestions.id, entry.id), eq(quizQuestions.quizId, quiz.id)));
          idByPosition.set(entry.position, entry.id);
        }

        if (plan.toInsert.length > 0) {
          const inserted = await tx
            .insert(quizQuestions)
            .values(
              plan.toInsert.map((entry) => ({
                quizId: quiz.id,
                position: entry.position,
                promptEn: entry.item.promptEn,
                promptBn: entry.item.promptBn,
                options: entry.item.options,
                correctIndex: entry.item.correctIndex,
                hintEn: entry.item.hintEn,
                hintBn: entry.item.hintBn,
              })),
            )
            .returning({ id: quizQuestions.id, position: quizQuestions.position });
          for (const row of inserted) {
            idByPosition.set(row.position, row.id);
          }
        }

        savedItemIds = parsed.data.questions.map((_, idx) => idByPosition.get(idx) ?? "");

        await tx
          .update(missions)
          .set({ updatedBy: actor.id, updatedAt: now })
          .where(eq(missions.id, mission.id));
      });
    } else if (step === "rewards") {
      const parsed = missionStep5Schema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "invalidInput" };

      if (parsed.data.badgeId) {
        const [badge] = await db
          .select({ id: badges.id })
          .from(badges)
          .where(eq(badges.id, parsed.data.badgeId))
          .limit(1);
        if (!badge) return { ok: false, error: "badgeNotFound" };
      }

      await db
        .update(missions)
        .set({
          xpReward: parsed.data.xpReward,
          badgeId: parsed.data.badgeId,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .where(eq(missions.id, mission.id));
    } else {
      return { ok: false, error: "invalidInput" };
    }

    revalidateMissionPaths(mission.courseId, mission.id);
    return {
      ok: true,
      data: {
        savedAt: now.toISOString(),
        ...(savedItemIds ? { itemIds: savedItemIds } : {}),
      },
    };
  } catch (error) {
    console.error("saveMissionStep failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export async function publishMission(
  missionId: string,
): Promise<MissionActionResult<undefined>> {
  await requireRole("teacher", "admin");
  if (!isUuid(missionId)) return { ok: false, error: "missionNotFound" };

  const db = getDb();
  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "missionNotFound" };

  const actor = await requireTeacherCourse(mission.courseId);

  try {
    const result = await db.transaction(async (tx): Promise<MissionActionResult<undefined>> => {
      const [fresh] = await tx
        .select()
        .from(missions)
        .where(eq(missions.id, mission.id))
        .limit(1);
      if (!fresh) return { ok: false, error: "missionNotFound" };

      const [video] = await tx
        .select()
        .from(theoryVideos)
        .where(eq(theoryVideos.missionId, fresh.id))
        .limit(1);

      const ppRows = video
        ? await tx
            .select({ timestampSeconds: pausePoints.timestampSeconds })
            .from(pausePoints)
            .where(eq(pausePoints.videoId, video.id))
            .orderBy(asc(pausePoints.position))
        : [];

      const [quiz] = await tx
        .select({ id: quizzes.id })
        .from(quizzes)
        .where(eq(quizzes.missionId, fresh.id))
        .limit(1);

      const qRows = quiz
        ? await tx
            .select({ id: quizQuestions.id })
            .from(quizQuestions)
            .where(eq(quizQuestions.quizId, quiz.id))
        : [];

      const issues = getPublishIssues({
        titleEn: fresh.titleEn,
        titleBn: fresh.titleBn,
        storyIntroEn: fresh.storyIntroEn,
        storyIntroBn: fresh.storyIntroBn,
        physicalTaskEn: fresh.physicalTaskEn,
        physicalTaskBn: fresh.physicalTaskBn,
        video: video
          ? { youtubeVideoId: video.youtubeVideoId, durationSeconds: video.durationSeconds }
          : null,
        pausePoints: ppRows,
        quizQuestionCount: qRows.length,
      });

      if (issues.length > 0) {
        return { ok: false, error: "incompleteMission", publishIssues: issues };
      }

      const now = new Date();
      await tx
        .update(missions)
        .set({
          status: "published",
          publishedAt: fresh.publishedAt ?? now,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .where(eq(missions.id, fresh.id));

      await seedMissionStateForPublishedMission(tx, {
        courseId: fresh.courseId,
        missionId: fresh.id,
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.publish",
        entityType: "mission",
        entityId: fresh.id,
        metadata: { courseId: fresh.courseId, position: fresh.position },
      });

      return { ok: true, data: undefined };
    });

    if (result.ok) revalidateMissionPaths(mission.courseId, mission.id);
    return result;
  } catch (error) {
    console.error("publishMission failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export async function unpublishMission(
  missionId: string,
): Promise<MissionActionResult<undefined>> {
  await requireRole("teacher", "admin");
  if (!isUuid(missionId)) return { ok: false, error: "missionNotFound" };

  const db = getDb();
  const [mission] = await db
    .select({ id: missions.id, courseId: missions.courseId, status: missions.status })
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "missionNotFound" };

  const actor = await requireTeacherCourse(mission.courseId);

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(missions)
        .set({ status: "draft", updatedBy: actor.id, updatedAt: new Date() })
        .where(eq(missions.id, mission.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.unpublish",
        entityType: "mission",
        entityId: mission.id,
        metadata: { courseId: mission.courseId },
      });
    });

    revalidateMissionPaths(mission.courseId, mission.id);
    return { ok: true, data: undefined };
  } catch (error) {
    console.error("unpublishMission failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export async function deleteDraft(
  missionId: string,
): Promise<MissionActionResult<{ courseId: string }>> {
  await requireRole("teacher", "admin");
  if (!isUuid(missionId)) return { ok: false, error: "missionNotFound" };

  const db = getDb();
  const [mission] = await db
    .select({ id: missions.id, courseId: missions.courseId, status: missions.status, titleEn: missions.titleEn })
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);
  if (!mission) return { ok: false, error: "missionNotFound" };

  const actor = await requireTeacherCourse(mission.courseId);

  if (mission.status !== "draft") {
    return { ok: false, error: "cannotDeletePublished" };
  }

  try {
    await db.transaction(async (tx) => {
      await tx.delete(missions).where(eq(missions.id, mission.id));
      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.delete_draft",
        entityType: "mission",
        entityId: mission.id,
        metadata: { courseId: mission.courseId, titleEn: mission.titleEn },
      });
    });

    revalidateMissionPaths(mission.courseId);
    return { ok: true, data: { courseId: mission.courseId } };
  } catch (error) {
    console.error("deleteDraft failed:", error);
    return { ok: false, error: "unknown" };
  }
}

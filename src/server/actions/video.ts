"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  pausePointAnswers,
  pausePoints,
  theoryVideos,
  videoProgress,
} from "@/db/schema";
import { hasStudentMissionAccess, requireRole } from "@/lib/dal";
import { isVideoCompleted } from "@/lib/video-progress";

const answerSchema = z.object({
  pausePointId: z.uuid(),
  selectedIndex: z.number().int().min(0).max(3),
});

export type PausePointAnswerResult =
  | {
      ok: true;
      correct: boolean;
      explanationEn: string | null;
      explanationBn: string | null;
      videoCompleted: boolean;
    }
  | { ok: false; error: "invalidInput" | "notFound" | "forbidden" | "unknown" };

/**
 * Verifies a student's answer to a video pause-point question server-side
 * (docs/08-v1-architecture-blueprint.md §6.3). Never returns `correctIndex`.
 */
export async function answerPausePoint(input: {
  pausePointId: string;
  selectedIndex: number;
}): Promise<PausePointAnswerResult> {
  const student = await requireRole("student");
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    const db = getDb();
    const [pp] = await db
      .select()
      .from(pausePoints)
      .where(eq(pausePoints.id, parsed.data.pausePointId))
      .limit(1);
    if (!pp) return { ok: false, error: "notFound" };

    const [video] = await db
      .select()
      .from(theoryVideos)
      .where(eq(theoryVideos.id, pp.videoId))
      .limit(1);
    if (!video) return { ok: false, error: "notFound" };

    const canAccess = await hasStudentMissionAccess(student.id, video.missionId);
    if (!canAccess) return { ok: false, error: "forbidden" };

    const correct = parsed.data.selectedIndex === pp.correctIndex;
    if (!correct) {
      return {
        ok: true,
        correct: false,
        explanationEn: null,
        explanationBn: null,
        videoCompleted: false,
      };
    }

    const now = new Date();
    let videoCompleted = false;

    await db.transaction(async (tx) => {
      await tx
        .insert(pausePointAnswers)
        .values({
          studentId: student.id,
          pausePointId: pp.id,
          attempts: 1,
          answeredCorrectlyAt: now,
        })
        .onConflictDoNothing({
          target: [pausePointAnswers.studentId, pausePointAnswers.pausePointId],
        });

      const allPoints = await tx
        .select({ id: pausePoints.id })
        .from(pausePoints)
        .where(eq(pausePoints.videoId, video.id))
        .orderBy(asc(pausePoints.position));

      const answeredRows = await tx
        .select({ pausePointId: pausePointAnswers.pausePointId })
        .from(pausePointAnswers)
        .where(eq(pausePointAnswers.studentId, student.id));
      const answeredSet = new Set(answeredRows.map((r) => r.pausePointId));
      const answeredCount = allPoints.filter((p) => answeredSet.has(p.id)).length;

      const [prog] = await tx
        .select()
        .from(videoProgress)
        .where(and(eq(videoProgress.studentId, student.id), eq(videoProgress.videoId, video.id)))
        .limit(1);

      const maxWatched = Math.max(prog?.maxWatchedSeconds ?? 0, pp.timestampSeconds);
      const completedNow = isVideoCompleted({
        maxWatchedSeconds: maxWatched,
        durationSeconds: video.durationSeconds,
        totalPausePoints: allPoints.length,
        answeredPausePoints: answeredCount,
      });

      const completedAt = prog?.completedAt ?? (completedNow ? now : null);
      videoCompleted = Boolean(completedAt);

      await tx
        .insert(videoProgress)
        .values({
          studentId: student.id,
          videoId: video.id,
          maxWatchedSeconds: maxWatched,
          completedAt,
          heartbeatAt: now,
        })
        .onConflictDoUpdate({
          target: [videoProgress.studentId, videoProgress.videoId],
          set: {
            maxWatchedSeconds: maxWatched,
            completedAt,
            heartbeatAt: now,
          },
        });
    });

    revalidatePath(`/student/missions/${video.missionId}`);
    return {
      ok: true,
      correct: true,
      explanationEn: pp.explanationEn,
      explanationBn: pp.explanationBn,
      videoCompleted,
    };
  } catch (error) {
    console.error("answerPausePoint failed:", error);
    return { ok: false, error: "unknown" };
  }
}

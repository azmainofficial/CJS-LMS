import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  pausePointAnswers,
  pausePoints,
  theoryVideos,
  videoProgress,
} from "@/db/schema";
import { getSessionUser, hasStudentMissionAccess } from "@/lib/dal";
import { computeNextMaxWatched, isVideoCompleted } from "@/lib/video-progress";

const heartbeatSchema = z.object({
  videoId: z.uuid(),
  watchedSeconds: z.number().min(0).max(7200),
});

/**
 * POST /api/progress/video (docs/08-v1-architecture-blueprint.md §6.3).
 * Monotonically increases `max_watched_seconds` and marks `completed_at`
 * server-side once full duration + all pause points are satisfied.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "student") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidJson" }, { status: 400 });
  }

  const parsed = heartbeatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const db = getDb();
  const [video] = await db
    .select()
    .from(theoryVideos)
    .where(eq(theoryVideos.id, parsed.data.videoId))
    .limit(1);
  if (!video) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  // Verify the student has active enrollment + published unlocked/completed access.
  const canAccess = await hasStudentMissionAccess(user.id, video.missionId);
  if (!canAccess) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const allPoints = await db
    .select({ id: pausePoints.id, timestampSeconds: pausePoints.timestampSeconds })
    .from(pausePoints)
    .where(eq(pausePoints.videoId, video.id))
    .orderBy(asc(pausePoints.timestampSeconds));

  const answeredRows = await db
    .select({ pausePointId: pausePointAnswers.pausePointId })
    .from(pausePointAnswers)
    .where(eq(pausePointAnswers.studentId, user.id));
  const answeredSet = new Set(answeredRows.map((r) => r.pausePointId));

  const answeredCount = allPoints.filter((p) => answeredSet.has(p.id)).length;
  const earliestUnanswered = allPoints.find((p) => !answeredSet.has(p.id)) ?? null;

  const [existing] = await db
    .select()
    .from(videoProgress)
    .where(and(eq(videoProgress.studentId, user.id), eq(videoProgress.videoId, video.id)))
    .limit(1);

  const nextMax = computeNextMaxWatched({
    currentMax: existing?.maxWatchedSeconds ?? 0,
    reportedSeconds: parsed.data.watchedSeconds,
    durationSeconds: video.durationSeconds,
    earliestUnansweredPauseSeconds: earliestUnanswered?.timestampSeconds ?? null,
  });

  const now = new Date();
  const completedNow = isVideoCompleted({
    maxWatchedSeconds: nextMax,
    durationSeconds: video.durationSeconds,
    totalPausePoints: allPoints.length,
    answeredPausePoints: answeredCount,
  });

  const completedAt = existing?.completedAt ?? (completedNow ? now : null);

  await db
    .insert(videoProgress)
    .values({
      studentId: user.id,
      videoId: video.id,
      maxWatchedSeconds: nextMax,
      completedAt,
      heartbeatAt: now,
    })
    .onConflictDoUpdate({
      target: [videoProgress.studentId, videoProgress.videoId],
      set: {
        maxWatchedSeconds: nextMax,
        completedAt,
        heartbeatAt: now,
      },
    });

  return NextResponse.json({
    ok: true,
    maxWatchedSeconds: nextMax,
    completed: Boolean(completedAt),
  });
}

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { quizAttempts, quizzes, submissionMedia } from "@/db/schema";
import { getSessionUser, hasStudentMissionAccess } from "@/lib/dal";
import { getUploadLimits, isVideoMimeType } from "@/lib/r2";
import {
  MAX_COMPRESSED_VIDEO_BYTES,
  createSupabaseSignedUploadUrl,
  isSupabaseStorageConfigured,
  mediaObjectKey,
} from "@/lib/supabase-storage";

const ticketSchema = z.object({
  missionId: z.uuid(),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
});

/**
 * POST /api/uploads/video/ticket
 * Issues a direct-to-Supabase signed upload URL (or local PUT endpoint in local mode)
 * for compressed student build videos (<= 12 MB so 50+ concurrent students fit inside
 * Supabase's 1 GB free bucket).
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
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const { missionId, mimeType, sizeBytes } = parsed.data;
  if (!isVideoMimeType(mimeType)) {
    return NextResponse.json({ error: "unsupportedVideoType" }, { status: 400 });
  }
  if (sizeBytes > MAX_COMPRESSED_VIDEO_BYTES) {
    return NextResponse.json({ error: "videoTooLarge" }, { status: 400 });
  }

  const db = getDb();
  if (!(await hasStudentMissionAccess(user.id, missionId))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.missionId, missionId))
    .limit(1);
  if (quiz) {
    const [passed] = await db
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.quizId, quiz.id),
          eq(quizAttempts.studentId, user.id),
          eq(quizAttempts.passed, true),
        ),
      )
      .limit(1);
    if (!passed) {
      return NextResponse.json({ error: "quizNotPassed" }, { status: 403 });
    }
  }

  const limits = getUploadLimits();
  const [unattached] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(submissionMedia)
    .where(
      and(
        eq(submissionMedia.studentId, user.id),
        isNull(submissionMedia.submissionId),
      ),
    );
  if ((unattached?.count ?? 0) >= limits.maxPendingMediaPerStudent) {
    return NextResponse.json({ error: "tooManyUploads" }, { status: 429 });
  }

  const mediaId = randomUUID();
  const objectKey = mediaObjectKey(user.id, mediaId, mimeType);

  try {
    await db.insert(submissionMedia).values({
      id: mediaId,
      studentId: user.id,
      missionId,
      kind: "video",
      status: "pending",
      mimeType,
      sizeBytes,
    });

    if (isSupabaseStorageConfigured()) {
      const { signedUrl } = await createSupabaseSignedUploadUrl(objectKey);
      return NextResponse.json({
        ok: true,
        mode: "supabase",
        mediaId,
        uploadUrl: signedUrl,
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "local",
      mediaId,
      uploadUrl: `/api/uploads/video/local/${mediaId}`,
    });
  } catch (error) {
    console.error("Video upload ticket failed:", error);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }
}

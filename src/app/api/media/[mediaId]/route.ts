import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { batches, enrollments, missions, submissionMedia } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";
import { isR2Configured, readLocalMedia } from "@/lib/local-media";
import { createPresignedReadUrl } from "@/lib/r2";
import {
  createSupabaseSignedReadUrl,
  extensionForMediaMime,
  isSupabaseStorageConfigured,
  mediaObjectKey,
} from "@/lib/supabase-storage";
import { isUuid } from "@/lib/uuid";

type RouteContext = {
  params: Promise<{ mediaId: string }>;
};

/**
 * GET /api/media/[mediaId]
 * Child-safety private media delivery for photos & videos:
 * - Student: owner only
 * - Teacher: assigned to an active batch of the student
 * - Admin: allowed
 * Supports `?download=1` for teacher backup downloads and returns 410 if archived.
 */
export async function GET(request: Request, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { mediaId } = await context.params;
  if (!isUuid(mediaId)) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const db = getDb();
  const [media] = await db
    .select()
    .from(submissionMedia)
    .where(eq(submissionMedia.id, mediaId))
    .limit(1);

  if (!media || media.status !== "ready") {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  if (media.storageDeletedAt) {
    return NextResponse.json({ error: "archived" }, { status: 410 });
  }

  // Authorize access
  if (user.role === "student" && media.studentId !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (user.role === "teacher") {
    const [sharedBatch] = await db
      .select({ id: batches.id })
      .from(missions)
      .innerJoin(batches, eq(batches.courseId, missions.courseId))
      .innerJoin(enrollments, eq(enrollments.batchId, batches.id))
      .where(
        and(
          eq(missions.id, media.missionId),
          eq(enrollments.studentId, media.studentId),
          eq(batches.teacherId, user.id),
          isNull(enrollments.removedAt),
        ),
      )
      .limit(1);
    if (!sharedBatch) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const url = new URL(request.url);
  const wantDownload = url.searchParams.get("download") === "1";
  const ext = extensionForMediaMime(media.mimeType);
  const filename = `crj-${media.kind}-${media.id.slice(0, 8)}.${ext}`;
  const objectKey = mediaObjectKey(media.studentId, media.id, media.mimeType);

  if (isSupabaseStorageConfigured()) {
    const signedUrl = await createSupabaseSignedReadUrl(
      objectKey,
      180,
      wantDownload ? filename : undefined,
    );
    const res = NextResponse.redirect(signedUrl, { status: 302 });
    res.headers.set("Cache-Control", "no-store, private");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  }

  if (isR2Configured()) {
    const signedUrl = await createPresignedReadUrl(objectKey);
    const res = NextResponse.redirect(signedUrl, { status: 302 });
    res.headers.set("Cache-Control", "no-store, private");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  }

  const buffer = await readLocalMedia(objectKey);
  if (!buffer) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": media.mimeType,
      "Content-Disposition": wantDownload
        ? `attachment; filename="${filename}"`
        : "inline",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

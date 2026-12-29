import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { submissionMedia } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";
import { readLocalMedia } from "@/lib/local-media";
import { validateUploadedVideoProbe } from "@/lib/media-validation";
import {
  MAX_COMPRESSED_VIDEO_BYTES,
  deleteStoredMediaObject,
  inspectSupabaseObject,
  isSupabaseStorageConfigured,
  mediaObjectKey,
} from "@/lib/supabase-storage";

const completeSchema = z.object({
  mediaId: z.uuid(),
});

/**
 * POST /api/uploads/video/complete
 * Verifies the uploaded video object actually exists in storage, fits within
 * MAX_COMPRESSED_VIDEO_BYTES (12 MB), and matches real video container magic
 * bytes before marking `submission_media.status = "ready"`.
 * Invalid or oversized objects are rejected with 400 and cleaned up best-effort.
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

  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const db = getDb();
  const [media] = await db
    .select({
      id: submissionMedia.id,
      studentId: submissionMedia.studentId,
      mimeType: submissionMedia.mimeType,
    })
    .from(submissionMedia)
    .where(
      and(
        eq(submissionMedia.id, parsed.data.mediaId),
        eq(submissionMedia.studentId, user.id),
        eq(submissionMedia.kind, "video"),
        eq(submissionMedia.status, "pending"),
      ),
    )
    .limit(1);

  if (!media) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const objectKey = mediaObjectKey(user.id, media.id, media.mimeType);
  let probe: { exists: boolean; sizeBytes: number; headerBytes: Uint8Array };

  try {
    if (isSupabaseStorageConfigured()) {
      probe = await inspectSupabaseObject(objectKey);
    } else {
      const localBytes = await readLocalMedia(objectKey);
      probe = localBytes
        ? {
            exists: true,
            sizeBytes: localBytes.byteLength,
            headerBytes: localBytes.subarray(0, 64),
          }
        : { exists: false, sizeBytes: 0, headerBytes: new Uint8Array() };
    }
  } catch (error) {
    console.error("Video upload verification failed:", error);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  const verified = validateUploadedVideoProbe({
    exists: probe.exists,
    sizeBytes: probe.sizeBytes,
    maxBytes: MAX_COMPRESSED_VIDEO_BYTES,
    declaredMime: media.mimeType,
    headerBytes: probe.headerBytes,
  });

  if (!verified.ok) {
    if (probe.exists) {
      await deleteStoredMediaObject(user.id, media.id, media.mimeType).catch((err) => {
        console.error(`Failed to delete invalid video object ${media.id}:`, err);
      });
    }
    await db
      .delete(submissionMedia)
      .where(and(eq(submissionMedia.id, media.id), eq(submissionMedia.status, "pending")))
      .catch(() => {});
    return NextResponse.json({ error: verified.error }, { status: 400 });
  }

  const [updated] = await db
    .update(submissionMedia)
    .set({
      status: "ready",
      sizeBytes: verified.sizeBytes,
      completedAt: new Date(),
    })
    .where(
      and(
        eq(submissionMedia.id, media.id),
        eq(submissionMedia.studentId, user.id),
        eq(submissionMedia.kind, "video"),
        eq(submissionMedia.status, "pending"),
      ),
    )
    .returning({
      id: submissionMedia.id,
      mimeType: submissionMedia.mimeType,
      sizeBytes: submissionMedia.sizeBytes,
    });

  if (!updated) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    mediaId: updated.id,
    kind: "video",
    mimeType: updated.mimeType,
    sizeBytes: updated.sizeBytes,
    url: `/api/media/${updated.id}`,
  });
}

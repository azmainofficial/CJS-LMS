import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { submissionMedia } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";
import { writeLocalMedia } from "@/lib/local-media";
import { validateUploadedVideoProbe } from "@/lib/media-validation";
import {
  MAX_COMPRESSED_VIDEO_BYTES,
  isSupabaseStorageConfigured,
  mediaObjectKey,
} from "@/lib/supabase-storage";
import { isUuid } from "@/lib/uuid";

type RouteContext = {
  params: Promise<{ mediaId: string }>;
};

/**
 * PUT /api/uploads/video/local/[mediaId]
 * Local-mode fallback video receiver when Supabase Storage is not configured.
 * Enforces size cap and real video container magic bytes before storing.
 */
export async function PUT(request: Request, context: RouteContext) {
  if (isSupabaseStorageConfigured()) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user || user.role !== "student") {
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
    .where(
      and(
        eq(submissionMedia.id, mediaId),
        eq(submissionMedia.studentId, user.id),
        eq(submissionMedia.kind, "video"),
        eq(submissionMedia.status, "pending"),
      ),
    )
    .limit(1);

  if (!media) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  const verified = validateUploadedVideoProbe({
    exists: true,
    sizeBytes: bytes.byteLength,
    maxBytes: MAX_COMPRESSED_VIDEO_BYTES,
    declaredMime: media.mimeType,
    headerBytes: bytes.subarray(0, 64),
  });

  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: 400 });
  }

  const key = mediaObjectKey(user.id, media.id, media.mimeType);
  await writeLocalMedia(key, bytes);

  return NextResponse.json({ ok: true });
}

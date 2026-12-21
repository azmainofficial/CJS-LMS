import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import sharp from "sharp";
import { getDb } from "@/db";
import {
  quizAttempts,
  quizzes,
  submissionMedia,
} from "@/db/schema";
import { getSessionUser, hasStudentMissionAccess } from "@/lib/dal";
import { isR2Configured, writeLocalMedia } from "@/lib/local-media";
import { detectPhotoMimeFromMagicBytes } from "@/lib/media-validation";
import {
  getUploadLimits,
  putR2Object,
} from "@/lib/r2";
import {
  isSupabaseStorageConfigured,
  mediaObjectKey,
  putSupabaseObject,
} from "@/lib/supabase-storage";
import { isUuid } from "@/lib/uuid";

/**
 * POST /api/uploads/photo.
 * Accepts a photo (<= 5 MB), verifies student auth, mission access, quiz pass,
 * unattached media cap, and real magic bytes, strips all EXIF/GPS metadata,
 * compresses to compact WebP (<= 1280px, ~150-250 KB) for the 1 GB Supabase
 * free-tier budget, and stores privately in Supabase Storage -> R2 -> Local disk.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "student") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalidForm" }, { status: 400 });
  }

  const missionId = String(formData.get("missionId") ?? "");
  const file = formData.get("file");

  if (!isUuid(missionId) || !(file instanceof File)) {
    return NextResponse.json({ error: "invalidInput" }, { status: 400 });
  }

  const limits = getUploadLimits();
  if (file.size <= 0 || file.size > limits.maxPhotoBytes) {
    return NextResponse.json({ error: "fileTooLarge" }, { status: 400 });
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
    const [passedAttempt] = await db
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
    if (!passedAttempt) {
      return NextResponse.json({ error: "quizNotPassed" }, { status: 403 });
    }
  }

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

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectPhotoMimeFromMagicBytes(rawBytes);
  if (!detectedMime) {
    return NextResponse.json({ error: "unsupportedType" }, { status: 400 });
  }

  // Decode + re-encode with sharp to compact WebP: strips all EXIF/GPS/IPTC/XMP
  // metadata (child safety) and minimizes storage usage (~150-250 KB/photo).
  let cleanBytes: Uint8Array;
  try {
    const processed = await sharp(rawBytes)
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    cleanBytes = new Uint8Array(processed);
  } catch {
    return NextResponse.json({ error: "unsupportedType" }, { status: 400 });
  }

  const mediaId = randomUUID();
  const finalMime = "image/webp";
  const objectKey = mediaObjectKey(user.id, mediaId, finalMime);

  try {
    if (isSupabaseStorageConfigured()) {
      await putSupabaseObject(objectKey, cleanBytes, finalMime);
    } else if (isR2Configured()) {
      await putR2Object(objectKey, cleanBytes, finalMime);
    } else {
      await writeLocalMedia(objectKey, cleanBytes);
    }

    const now = new Date();
    await db.insert(submissionMedia).values({
      id: mediaId,
      studentId: user.id,
      missionId,
      kind: "photo",
      status: "ready",
      mimeType: finalMime,
      sizeBytes: cleanBytes.byteLength,
      completedAt: now,
    });

    return NextResponse.json({
      ok: true,
      mediaId,
      kind: "photo",
      mimeType: finalMime,
      sizeBytes: cleanBytes.byteLength,
      url: `/api/media/${mediaId}`,
    });
  } catch (error) {
    console.error("Photo upload failed:", error);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }
}

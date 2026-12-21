import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { submissionMedia } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";

const completeSchema = z.object({
  mediaId: z.uuid(),
});

/**
 * POST /api/uploads/video/complete
 * Marks a student's uploaded video row as `ready` after direct upload finishes.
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
  const [updated] = await db
    .update(submissionMedia)
    .set({ status: "ready", completedAt: new Date() })
    .where(
      and(
        eq(submissionMedia.id, parsed.data.mediaId),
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

import { NextResponse } from "next/server";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { submissionMedia, submissions } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";
import { deleteStoredMediaObject } from "@/lib/supabase-storage";

const RETENTION_DAYS = 7;

/**
 * GET /api/cron/storage-cleanup
 * Dual-purpose daily Vercel Cron job (zero-cost):
 * 1. Pings Supabase Postgres (`SELECT 1`) so the free project never pauses.
 * 2. Auto-deletes approved student videos older than 7 days from Supabase Storage
 *    to keep the 1 GB free bucket comfortably under capacity.
 *
 * Authorized via `Authorization: Bearer <CRON_SECRET>` or an Admin session.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const hasValidCronSecret = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!hasValidCronSecret) {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const db = getDb();

  // 1. Keep-alive DB ping
  await db.execute(sql`select 1`);

  // 2. Sweep approved videos older than RETENTION_DAYS
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const expiredVideos = await db
    .select({
      id: submissionMedia.id,
      studentId: submissionMedia.studentId,
      mimeType: submissionMedia.mimeType,
    })
    .from(submissionMedia)
    .innerJoin(submissions, eq(submissionMedia.submissionId, submissions.id))
    .where(
      and(
        eq(submissionMedia.kind, "video"),
        eq(submissionMedia.status, "ready"),
        isNull(submissionMedia.storageDeletedAt),
        eq(submissions.status, "approved"),
        lt(submissions.reviewedAt, cutoff),
      ),
    )
    .limit(50);

  let purged = 0;
  const now = new Date();
  for (const item of expiredVideos) {
    try {
      await deleteStoredMediaObject(item.studentId, item.id, item.mimeType);
      await db
        .update(submissionMedia)
        .set({ storageDeletedAt: now })
        .where(eq(submissionMedia.id, item.id));
      purged += 1;
    } catch (error) {
      console.error(`Auto-purge failed for media ${item.id}:`, error);
    }
  }

  return NextResponse.json({
    ok: true,
    keepAlive: true,
    purgedVideos: purged,
    retentionDays: RETENTION_DAYS,
  });
}

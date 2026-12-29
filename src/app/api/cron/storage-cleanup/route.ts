import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits, submissionMedia, submissions } from "@/db/schema";
import { getSessionUser } from "@/lib/dal";
import { deleteStoredMediaObject } from "@/lib/supabase-storage";

const RETENTION_DAYS = 7;
const ABANDONED_MEDIA_HOURS = 24;

function isValidBearerSecret(authHeader: string, secret: string | undefined): boolean {
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`, "utf8");
  const actual = Buffer.from(authHeader, "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/**
 * GET /api/cron/storage-cleanup
 * Daily Vercel Cron maintenance job (zero-cost):
 * 1. Pings Supabase Postgres (`SELECT 1`) so the free project never pauses.
 * 2. Auto-deletes approved student videos older than 7 days from storage.
 * 3. Purges expired rows from `rate_limits` (`expires_at < now()`).
 * 4. Purges abandoned unattached `submission_media` older than 24 hours
 *    (`submission_id IS NULL`) along with best-effort object deletion so
 *    abandoned uploads never trap students at `maxPendingMediaPerStudent`.
 *
 * Authorized via `Authorization: Bearer <CRON_SECRET>` (constant-time) or an Admin session.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const hasValidCronSecret = isValidBearerSecret(authHeader, cronSecret);

  if (!hasValidCronSecret) {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const db = getDb();
  const now = new Date();

  // 1. Keep-alive DB ping
  await db.execute(sql`select 1`);

  // 2. Sweep approved videos older than RETENTION_DAYS
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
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

  let purgedVideos = 0;
  for (const item of expiredVideos) {
    try {
      await deleteStoredMediaObject(item.studentId, item.id, item.mimeType);
      await db
        .update(submissionMedia)
        .set({ storageDeletedAt: now })
        .where(eq(submissionMedia.id, item.id));
      purgedVideos += 1;
    } catch (error) {
      console.error(`Auto-purge failed for media ${item.id}:`, error);
    }
  }

  // 3. Purge expired `rate_limits` rows
  const deletedRateLimits = await db
    .delete(rateLimits)
    .where(lt(rateLimits.expiresAt, now))
    .returning({ key: rateLimits.key });

  // 4. Purge abandoned unattached `submission_media` older than 24 hours
  const abandonedCutoff = new Date(now.getTime() - ABANDONED_MEDIA_HOURS * 60 * 60 * 1000);
  const abandonedMedia = await db
    .select({
      id: submissionMedia.id,
      studentId: submissionMedia.studentId,
      mimeType: submissionMedia.mimeType,
    })
    .from(submissionMedia)
    .where(
      and(
        isNull(submissionMedia.submissionId),
        lt(submissionMedia.createdAt, abandonedCutoff),
      ),
    )
    .limit(100);

  let purgedAbandonedMedia = 0;
  for (const item of abandonedMedia) {
    try {
      await deleteStoredMediaObject(item.studentId, item.id, item.mimeType).catch((err) => {
        console.error(`Best-effort storage delete failed for abandoned media ${item.id}:`, err);
      });
      const removed = await db
        .delete(submissionMedia)
        .where(and(eq(submissionMedia.id, item.id), isNull(submissionMedia.submissionId)))
        .returning({ id: submissionMedia.id });
      if (removed.length > 0) purgedAbandonedMedia += 1;
    } catch (error) {
      console.error(`Failed to purge abandoned media ${item.id}:`, error);
    }
  }

  return NextResponse.json({
    ok: true,
    keepAlive: true,
    purgedVideos,
    purgedRateLimits: deletedRateLimits.length,
    purgedAbandonedMedia,
    retentionDays: RETENTION_DAYS,
    abandonedMediaHours: ABANDONED_MEDIA_HOURS,
  });
}

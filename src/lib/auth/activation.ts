import "server-only";

import { and, eq, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  allowlistEntries,
  batches,
  enrollments,
  sessions,
  users,
  type User,
} from "@/db/schema";
import { normalizeEmail } from "@/lib/email";
import { seedMissionStatesForCourse } from "@/lib/missions";

/**
 * First-request activation + revocation guard
 * (docs/08-v1-architecture-blueprint.md §2.2.4–6).
 *
 * - `resolveActiveUser(userId)` is called by the DAL on every request. It reads
 *   the user row fresh from the DB (database sessions, D9), rejects deactivated
 *   or revoked users, and runs the idempotent activation transaction once.
 * - Activation copies `role` and `displayName` from the active allowlist entry,
 *   marks the entry `accepted`, and — for students with a `default_batch_id` —
 *   seeds the enrollment + mission states (`ON CONFLICT DO NOTHING`).
 */

function newDisplayName(allowlistName: string | null, googleName: string | null, email: string) {
  return (
    allowlistName?.trim() ||
    googleName?.trim() ||
    email.split("@")[0] ||
    email
  );
}

async function deleteUserSessions(userId: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.userId, userId));
}

/** Runs the allowlist → user linkage transaction (only when `activated_at` is null). */
async function activateUser(userId: string): Promise<User | null> {
  return getDb().transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user || !user.isActive) return null;

    const email = normalizeEmail(user.email);
    if (!email) return null;

    const [entry] = await tx
      .select()
      .from(allowlistEntries)
      .where(
        and(
          sql`lower(${allowlistEntries.email}) = ${email}`,
          ne(allowlistEntries.status, "revoked"),
        ),
      )
      .limit(1);

    if (!entry) {
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
      return null;
    }

    // Another concurrent request may already have activated this user.
    if (user.activatedAt) return user;

    const now = new Date();
    const [updated] = await tx
      .update(users)
      .set({
        role: entry.role,
        displayName: newDisplayName(entry.displayName, user.name, email),
        activatedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();

    await tx
      .update(allowlistEntries)
      .set({ status: "accepted", acceptedBy: user.id, acceptedAt: now })
      .where(eq(allowlistEntries.id, entry.id));

    if (entry.role === "student" && entry.defaultBatchId) {
      const [batch] = await tx
        .select({ id: batches.id, courseId: batches.courseId })
        .from(batches)
        .where(eq(batches.id, entry.defaultBatchId))
        .limit(1);

      if (batch) {
        await tx
          .insert(enrollments)
          .values({ studentId: user.id, batchId: batch.id })
          .onConflictDoNothing({ target: [enrollments.studentId, enrollments.batchId] });
        await seedMissionStatesForCourse(tx, {
          studentId: user.id,
          courseId: batch.courseId,
        });
      }
    }

    return updated ?? null;
  });
}

/**
 * Loads the user fresh and verifies they are still active AND still on the
 * allowlist. Returns null (and clears their sessions) otherwise.
 */
export async function resolveActiveUser(userId: string): Promise<User | null> {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;

  if (!user.isActive) {
    await deleteUserSessions(user.id);
    return null;
  }

  if (!user.activatedAt) {
    return activateUser(user.id);
  }

  const email = normalizeEmail(user.email);
  const [entry] = await db
    .select({ id: allowlistEntries.id })
    .from(allowlistEntries)
    .where(
      and(
        sql`lower(${allowlistEntries.email}) = ${email}`,
        ne(allowlistEntries.status, "revoked"),
      ),
    )
    .limit(1);

  if (!entry) {
    await deleteUserSessions(user.id);
    return null;
  }

  return user;
}

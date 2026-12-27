import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb } from "@/db";
import {
  batches,
  enrollments,
  missions,
  sessions,
  studentMissionState,
  type User,
  type UserRole,
} from "@/db/schema";
import { resolveActiveUser } from "@/lib/auth/activation";
import { roleHome } from "@/lib/rbac";
import { isUuid } from "@/lib/uuid";

/**
 * Data Access Layer (docs/08-v1-architecture-blueprint.md §2.4).
 * Every protected page and Server Action must go through these helpers before
 * reading or writing data. Roles/permissions are read fresh from the DB
 * (database sessions + activation guard), never trusted from the client.
 */

export type SessionUser = User;

/** Current active, allowlisted user (memoized per request), or null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // 1. Direct database session lookup (works identically for Password & OAuth sessions,
  //    even if Google OAuth env vars are not configured on beta deploys).
  const cookieStore = await cookies();
  const token =
    cookieStore.get("__Secure-authjs.session-token")?.value ??
    cookieStore.get("authjs.session-token")?.value;

  if (token) {
    try {
      const [row] = await getDb()
        .select({ userId: sessions.userId })
        .from(sessions)
        .where(and(eq(sessions.sessionToken, token), gt(sessions.expires, new Date())))
        .limit(1);

      if (row?.userId && isUuid(row.userId)) {
        return resolveActiveUser(row.userId);
      }
    } catch (err) {
      console.error("Direct session lookup failed:", err);
    }
  }

  // 2. Fallback to Auth.js `auth()` (fail-closed to null so /sign-in never 500s).
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId || !isUuid(userId)) return null;
    return resolveActiveUser(userId);
  } catch {
    return null;
  }
});

/** Redirects to /sign-in when there is no valid, active, allowlisted session. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** Requires one of the given roles; other signed-in roles go to their own home. */
export async function requireRole(...roles: UserRole[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(roleHome(user.role));
  return user;
}

/** Admin, or the teacher assigned to this batch. */
export async function requireTeacherBatch(batchId: string): Promise<SessionUser> {
  const user = await requireRole("teacher", "admin");
  if (user.role === "admin") return user;
  if (!isUuid(batchId)) notFound();

  const [batch] = await getDb()
    .select({ id: batches.id })
    .from(batches)
    .where(and(eq(batches.id, batchId), eq(batches.teacherId, user.id)))
    .limit(1);
  if (!batch) notFound();
  return user;
}

/** Admin, or a teacher with at least one batch in this course (D6). */
export async function requireTeacherCourse(courseId: string): Promise<SessionUser> {
  const user = await requireRole("teacher", "admin");
  if (user.role === "admin") return user;
  if (!isUuid(courseId)) notFound();

  const [batch] = await getDb()
    .select({ id: batches.id })
    .from(batches)
    .where(and(eq(batches.courseId, courseId), eq(batches.teacherId, user.id)))
    .limit(1);
  if (!batch) notFound();
  return user;
}

/** Admin, or a student with an active (not removed) enrollment in this batch. */
export async function requireStudentBatch(batchId: string): Promise<SessionUser> {
  const user = await requireRole("student", "admin");
  if (user.role === "admin") return user;
  if (!isUuid(batchId)) notFound();

  const [enrollment] = await getDb()
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.batchId, batchId),
        eq(enrollments.studentId, user.id),
        isNull(enrollments.removedAt),
      ),
    )
    .limit(1);
  if (!enrollment) notFound();
  return user;
}

/**
 * Verifies in one query that:
 * (a) the mission is `published`,
 * (b) the student has a non-locked `student_mission_state`, and
 * (c) the student has an active (non-removed) enrollment in a batch of that course.
 */
export async function hasStudentMissionAccess(
  studentId: string,
  missionId: string,
): Promise<boolean> {
  if (!isUuid(studentId) || !isUuid(missionId)) return false;

  const [row] = await getDb()
    .select({ stateStatus: studentMissionState.status })
    .from(missions)
    .innerJoin(
      studentMissionState,
      and(
        eq(studentMissionState.missionId, missions.id),
        eq(studentMissionState.studentId, studentId),
      ),
    )
    .innerJoin(batches, eq(batches.courseId, missions.courseId))
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.batchId, batches.id),
        eq(enrollments.studentId, studentId),
        isNull(enrollments.removedAt),
      ),
    )
    .where(and(eq(missions.id, missionId), eq(missions.status, "published")))
    .limit(1);

  return Boolean(row && row.stateStatus !== "locked");
}

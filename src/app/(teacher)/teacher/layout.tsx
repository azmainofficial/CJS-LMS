import type { ReactNode } from "react";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { TeacherSidebarShell } from "@/components/teacher/teacher-sidebar-shell";
import { getDb } from "@/db";
import { batches, courses, enrollments, missions, submissions } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { pick } from "@/lib/i18n";

/**
 * Professional Teacher Workspace Layout with Dedicated Sidebar Navigation.
 * Loads the teacher's assigned batches (with enrolled student counts), courses
 * (with mission counts), and live pending review badge server-side.
 */
export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("teacher", "admin");
  const locale = (await getLocale()) as AppLocale;
  const db = getDb();

  const batchRows =
    user.role === "admin"
      ? await db
          .select({
            id: batches.id,
            name: batches.name,
            courseId: batches.courseId,
          })
          .from(batches)
          .orderBy(asc(batches.name))
      : await db
          .select({
            id: batches.id,
            name: batches.name,
            courseId: batches.courseId,
          })
          .from(batches)
          .where(eq(batches.teacherId, user.id))
          .orderBy(asc(batches.name));

  const courseRows = await db
    .select({
      id: courses.id,
      titleEn: courses.titleEn,
      titleBn: courses.titleBn,
      sortOrder: courses.sortOrder,
    })
    .from(courses)
    .orderBy(asc(courses.sortOrder), asc(courses.titleEn));

  const allowedCourseIds =
    user.role === "admin"
      ? new Set(courseRows.map((c) => c.id))
      : new Set(batchRows.map((b) => b.courseId));

  const visibleCourses = courseRows.filter((c) => allowedCourseIds.has(c.id));
  const courseById = new Map(courseRows.map((c) => [c.id, c]));
  const batchIds = batchRows.map((b) => b.id);

  const [studentCounts, missionCounts, pendingCountRows] = await Promise.all([
    batchIds.length > 0
      ? db
          .select({
            batchId: enrollments.batchId,
            count: sql<number>`count(*)::int`,
          })
          .from(enrollments)
          .where(and(inArray(enrollments.batchId, batchIds), isNull(enrollments.removedAt)))
          .groupBy(enrollments.batchId)
      : Promise.resolve([]),
    db
      .select({
        courseId: missions.courseId,
        total: sql<number>`count(*)::int`,
        published: sql<number>`count(*) filter (where ${missions.status} = 'published')::int`,
      })
      .from(missions)
      .groupBy(missions.courseId),
    batchIds.length > 0
      ? db
          .select({ count: sql<number>`count(distinct ${submissions.id})::int` })
          .from(submissions)
          .innerJoin(missions, eq(submissions.missionId, missions.id))
          .innerJoin(enrollments, eq(enrollments.studentId, submissions.studentId))
          .innerJoin(batches, eq(enrollments.batchId, batches.id))
          .where(
            and(
              eq(submissions.status, "submitted"),
              inArray(batches.id, batchIds),
              eq(batches.courseId, missions.courseId),
              isNull(enrollments.removedAt),
            ),
          )
      : Promise.resolve([{ count: 0 }]),
  ]);

  const studentCountByBatch = new Map(studentCounts.map((r) => [r.batchId, r.count]));
  const missionCountByCourse = new Map(missionCounts.map((r) => [r.courseId, r]));
  const pendingReviewCount = pendingCountRows[0]?.count ?? 0;

  return (
    <TeacherSidebarShell
      teacherName={user.displayName || user.email.split("@")[0]}
      teacherEmail={user.email}
      isAdmin={user.role === "admin"}
      pendingReviewCount={pendingReviewCount}
      batches={batchRows.map((b) => {
        const course = courseById.get(b.courseId);
        return {
          id: b.id,
          name: b.name,
          courseTitle: course
            ? pick(locale, { en: course.titleEn, bn: course.titleBn })
            : "",
          studentCount: studentCountByBatch.get(b.id) ?? 0,
        };
      })}
      courses={visibleCourses.map((c) => {
        const mc = missionCountByCourse.get(c.id);
        return {
          id: c.id,
          title: pick(locale, { en: c.titleEn, bn: c.titleBn }),
          publishedMissions: mc?.published ?? 0,
          totalMissions: mc?.total ?? 0,
        };
      })}
    >
      {children}
    </TeacherSidebarShell>
  );
}

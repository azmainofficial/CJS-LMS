import type { ReactNode } from "react";
import { asc, eq, sql } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { AdminSidebarShell } from "@/components/admin/admin-sidebar-shell";
import { getDb } from "@/db";
import { allowlistEntries, batches, courses, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { pick } from "@/lib/i18n";

/**
 * Executive Admin Console Layout with Dedicated Sidebar Navigation.
 * Every page below /admin re-checks `requireRole("admin")` itself too;
 * this layout loads live sidebar badge counts (via SQL aggregates) and course quick-links.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const db = getDb();

  const [[invitedCountRow], [activeUserCountRow], courseRows, batchRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(allowlistEntries)
      .where(eq(allowlistEntries.status, "invited")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.isActive, true)),
    db
      .select({
        id: courses.id,
        titleEn: courses.titleEn,
        titleBn: courses.titleBn,
        sortOrder: courses.sortOrder,
      })
      .from(courses)
      .orderBy(asc(courses.sortOrder), asc(courses.titleEn)),
    db
      .select({
        id: batches.id,
        courseId: batches.courseId,
        teacherId: batches.teacherId,
      })
      .from(batches),
  ]);

  const batchCountByCourse = new Map<string, number>();
  let unassignedBatchesCount = 0;
  for (const batch of batchRows) {
    batchCountByCourse.set(batch.courseId, (batchCountByCourse.get(batch.courseId) ?? 0) + 1);
    if (!batch.teacherId) unassignedBatchesCount += 1;
  }

  return (
    <AdminSidebarShell
      adminName={user.displayName || user.email.split("@")[0]}
      adminEmail={user.email}
      invitedCount={invitedCountRow?.count ?? 0}
      activeUsersCount={activeUserCountRow?.count ?? 0}
      coursesCount={courseRows.length}
      batchesCount={batchRows.length}
      unassignedBatchesCount={unassignedBatchesCount}
      courses={courseRows.map((course) => ({
        id: course.id,
        title: pick(locale, { en: course.titleEn, bn: course.titleBn }),
        batchCount: batchCountByCourse.get(course.id) ?? 0,
      }))}
    >
      {children}
    </AdminSidebarShell>
  );
}

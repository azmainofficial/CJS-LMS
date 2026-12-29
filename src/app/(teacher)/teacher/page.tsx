import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Plus,
  Users,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { getDb } from "@/db";
import { batches, courses, enrollments, missions, submissions, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("RoleHome");
  return { title: t("teacherMetaTitle") };
}

export default async function TeacherHomePage() {
  const user = await requireRole("teacher", "admin");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("TeacherHome");
  const db = getDb();

  // Admin sees all courses & batches; teachers see only their assigned batches (D6).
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
    .select()
    .from(courses)
    .orderBy(asc(courses.sortOrder), asc(courses.titleEn));

  const allowedCourseIds =
    user.role === "admin"
      ? new Set(courseRows.map((c) => c.id))
      : new Set(batchRows.map((b) => b.courseId));

  const visibleCourses = courseRows.filter((c) => allowedCourseIds.has(c.id));
  const courseById = new Map(courseRows.map((c) => [c.id, c]));
  const batchIds = batchRows.map((b) => b.id);

  const [missionCounts, batchEnrollments, pendingReviews] = await Promise.all([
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
          .select({
            batchId: enrollments.batchId,
            studentId: enrollments.studentId,
          })
          .from(enrollments)
          .where(and(inArray(enrollments.batchId, batchIds), isNull(enrollments.removedAt)))
      : Promise.resolve([]),
    batchIds.length > 0
      ? db
          .selectDistinctOn([submissions.id], {
            submissionId: submissions.id,
            missionTitleEn: missions.titleEn,
            missionTitleBn: missions.titleBn,
            missionPosition: missions.position,
            batchName: batches.name,
            studentName: users.displayName,
            studentEmail: users.email,
            studentAvatar: users.avatar,
            createdAt: submissions.createdAt,
          })
          .from(submissions)
          .innerJoin(missions, eq(submissions.missionId, missions.id))
          .innerJoin(users, eq(submissions.studentId, users.id))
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
          .orderBy(submissions.id, desc(submissions.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);

  const countsByCourse = new Map(missionCounts.map((r) => [r.courseId, r]));
  const studentCountByBatch = new Map<string, number>();
  const uniqueStudents = new Set<string>();
  for (const row of batchEnrollments) {
    uniqueStudents.add(row.studentId);
    studentCountByBatch.set(row.batchId, (studentCountByBatch.get(row.batchId) ?? 0) + 1);
  }

  const batchesByCourse = new Map<string, typeof batchRows>();
  for (const b of batchRows) {
    const list = batchesByCourse.get(b.courseId) ?? [];
    list.push(b);
    batchesByCourse.set(b.courseId, list);
  }

  const totalPublishedMissions = visibleCourses.reduce(
    (sum, c) => sum + (countsByCourse.get(c.id)?.published ?? 0),
    0,
  );
  const totalMissions = visibleCourses.reduce(
    (sum, c) => sum + (countsByCourse.get(c.id)?.total ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      {/* Executive Welcome Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#007A68] uppercase">
            {t("eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t("heading", { name: user.displayName || user.email.split("@")[0] })}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t("subtitle")}</p>
        </div>
        {visibleCourses[0] ? (
          <Link
            href={`/teacher/courses/${visibleCourses[0].id}/missions/new`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#007A68] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#006B5C] sm:hidden"
          >
            <Plus aria-hidden className="size-4" />
            {t("newMission")}
          </Link>
        ) : null}
      </header>

      {/* 4 Executive KPI Metric Cards (compact 2x2 on mobile so Review Queue sits near the fold) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">{t("kpiPending")}</span>
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-xl sm:size-9 ${
                pendingReviews.length > 0
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              <ClipboardCheck aria-hidden className="size-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 sm:mt-3">
            {formatNumber(pendingReviews.length, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">{t("kpiStudents")}</span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 sm:size-9">
              <GraduationCap aria-hidden className="size-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 sm:mt-3">
            {formatNumber(uniqueStudents.size, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">{t("kpiBatches")}</span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#007A68] sm:size-9">
              <Users aria-hidden className="size-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 sm:mt-3">
            {formatNumber(batchRows.length, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">{t("kpiPublished")}</span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 sm:size-9">
              <Layers aria-hidden className="size-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 sm:mt-3">
            {formatNumber(totalPublishedMissions, locale)}
            <span className="text-sm font-medium text-slate-500">
              {" "}
              / {formatNumber(totalMissions, locale)}
            </span>
          </p>
        </div>
      </section>

      {/* Two-Column Command Area: Submissions Queue + Active Class Batches */}
      <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Left: Submissions Review Queue */}
        <div
          id="pending-reviews"
          className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ClipboardCheck aria-hidden className="size-4 text-amber-600" />
              {t("pendingReviewsHeading", { count: formatNumber(pendingReviews.length, locale) })}
            </h2>
            {pendingReviews.length > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                {formatNumber(pendingReviews.length, locale)}
              </span>
            ) : null}
          </div>

          {pendingReviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 aria-hidden className="size-6" />
              </span>
              <p className="mt-3 text-sm font-bold text-slate-900">{t("allCaughtUpTitle")}</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">{t("allCaughtUpSubtitle")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingReviews.map((item) => (
                <li
                  key={item.submissionId}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarRenderer avatar={item.studentAvatar} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.studentName || item.studentEmail}
                        </p>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {item.batchName}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {t("pendingChapter", {
                          number: formatNumber(item.missionPosition, locale),
                          title: pick(locale, {
                            en: item.missionTitleEn,
                            bn: item.missionTitleBn,
                          }),
                        })}{" "}
                        • {formatDate(item.createdAt, locale)}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/teacher/submissions/${item.submissionId}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#007A68]"
                  >
                    {t("reviewButton")}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Active Class Batches Quick Panel */}
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Users aria-hidden className="size-4 text-[#007A68]" />
              {t("activeBatchesHeading")}
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              {formatNumber(batchRows.length, locale)}
            </span>
          </div>

          {batchRows.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              {t("emptySubtitle")}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {batchRows.map((batch) => {
                const course = courseById.get(batch.courseId);
                const count = studentCountByBatch.get(batch.id) ?? 0;

                return (
                  <li key={batch.id} className="space-y-3 px-5 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{batch.name}</p>
                        {course ? (
                          <p className="truncate text-xs text-slate-500">
                            {pick(locale, { en: course.titleEn, bn: course.titleBn })}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        {t("studentsCount", {
                          count,
                          countFormatted: formatNumber(count, locale),
                        })}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/teacher/batches/${batch.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#009B85] hover:text-[#007A68]"
                      >
                        {t("classOverview")}
                        <ArrowRight aria-hidden className="size-3.5" />
                      </Link>
                      <Link
                        href={`/teacher/batches/${batch.id}/attendance`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-[#007A68]/10 hover:text-[#007A68]"
                      >
                        <CalendarCheck2 aria-hidden className="size-3.5" />
                        {t("attendance")}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Courses & Mission Authoring Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BookOpen aria-hidden className="size-4 text-[#007A68]" />
            {t("coursesHeading")}
          </h2>
        </div>

        {visibleCourses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <BookOpen aria-hidden className="mx-auto size-10 text-slate-300" />
            <h3 className="mt-3 text-base font-bold text-slate-900">{t("emptyTitle")}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{t("emptySubtitle")}</p>
            {user.role === "admin" ? (
              <Link
                href="/admin/courses"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#007A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006B5C]"
              >
                {t("goToAdminCourses")}
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visibleCourses.map((course) => {
              const counts = countsByCourse.get(course.id) ?? { total: 0, published: 0 };
              const courseBatches = batchesByCourse.get(course.id) ?? [];
              const title = pick(locale, { en: course.titleEn, bn: course.titleBn });
              const region = pick(locale, { en: course.regionNameEn, bn: course.regionNameBn });
              const pubPct =
                counts.total > 0 ? Math.round((counts.published / counts.total) * 100) : 0;

              return (
                <article
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#007A68]">
                        {region}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {t("publishedRatio", {
                          percent: formatNumber(pubPct, locale),
                        })}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-lg font-bold text-slate-900">{title}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {t("missionStats", {
                        published: formatNumber(counts.published, locale),
                        total: formatNumber(counts.total, locale),
                      })}
                    </p>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#007A68] transition-all"
                        style={{ width: `${pubPct}%` }}
                      />
                    </div>

                    {courseBatches.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {courseBatches.map((b) => (
                          <Link
                            key={b.id}
                            href={`/teacher/batches/${b.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-[#009B85] hover:bg-teal-50/50 hover:text-[#007A68]"
                          >
                            <Users aria-hidden className="size-3 text-slate-400" />
                            {b.name}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <Link
                      href={`/teacher/courses/${course.id}/missions`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#007A68] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#006B5C]"
                    >
                      {t("manageMissions")}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </Link>
                    <Link
                      href={`/teacher/courses/${course.id}/missions/new`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Plus aria-hidden className="size-3.5" />
                      {t("newMission")}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

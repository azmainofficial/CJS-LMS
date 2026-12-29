import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import {
  allowlistEntries,
  auditLog,
  batches,
  courses,
  enrollments,
  missions,
  users,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminHome");
  return { title: t("metaTitle") };
}

const KNOWN_AUDIT_ACTIONS = new Set([
  "allowlist_invite",
  "allowlist_update",
  "allowlist_revoke",
  "allowlist_resend_invite",
  "batch_create",
  "batch_rename",
  "batch_assign_teacher",
  "course_create",
  "course_update",
  "enrollment_enroll",
  "enrollment_remove",
  "mission_create_draft",
  "mission_publish",
  "mission_unpublish",
  "mission_delete_draft",
  "mission_manual_unlock",
  "reward_award_badge",
  "submission_approve",
  "submission_request_revision",
  "user_update_display_name",
  "user_update_role",
  "user_reset_password",
  "user_deactivate",
  "user_reactivate",
] as const);

type KnownAuditKey =
  typeof KNOWN_AUDIT_ACTIONS extends Set<infer T> ? T : never;

function toAuditKey(action: string): KnownAuditKey | null {
  const normalized = action.replace(/\./g, "_");
  return KNOWN_AUDIT_ACTIONS.has(normalized as KnownAuditKey)
    ? (normalized as KnownAuditKey)
    : null;
}

/**
 * Executive Admin Command Dashboard (`/admin`).
 * Displays live KPIs, operational attention items (unassigned batches & pending invites),
 * quick management modules, live courses directory, and recent audit log activity.
 */
export default async function AdminHomePage() {
  const user = await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const [t, tRoles] = await Promise.all([
    getTranslations("AdminHome"),
    getTranslations("Roles"),
  ]);
  const db = getDb();

  const [
    allowlistRows,
    activeUserRows,
    courseRows,
    batchRows,
    enrollmentRows,
    missionCounts,
    recentAuditRows,
  ] = await Promise.all([
    db
      .select({
        id: allowlistEntries.id,
        email: allowlistEntries.email,
        role: allowlistEntries.role,
        displayName: allowlistEntries.displayName,
        status: allowlistEntries.status,
        createdAt: allowlistEntries.createdAt,
      })
      .from(allowlistEntries)
      .where(ne(allowlistEntries.status, "revoked"))
      .orderBy(desc(allowlistEntries.createdAt)),
    db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.isActive, true)),
    db
      .select({
        id: courses.id,
        titleEn: courses.titleEn,
        titleBn: courses.titleBn,
        regionNameEn: courses.regionNameEn,
        regionNameBn: courses.regionNameBn,
        themeKey: courses.themeKey,
        sortOrder: courses.sortOrder,
      })
      .from(courses)
      .orderBy(asc(courses.sortOrder), asc(courses.titleEn)),
    db
      .select({
        id: batches.id,
        name: batches.name,
        courseId: batches.courseId,
        teacherId: batches.teacherId,
      })
      .from(batches)
      .orderBy(asc(batches.name)),
    db
      .select({ id: enrollments.id, batchId: enrollments.batchId })
      .from(enrollments)
      .where(isNull(enrollments.removedAt)),
    db
      .select({
        courseId: missions.courseId,
        total: sql<number>`count(*)::int`,
        published: sql<number>`count(*) filter (where ${missions.status} = 'published')::int`,
      })
      .from(missions)
      .groupBy(missions.courseId),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entityType: auditLog.entityType,
        createdAt: auditLog.createdAt,
        actorName: users.displayName,
        actorEmail: users.email,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.actorId, users.id))
      .orderBy(desc(auditLog.createdAt))
      .limit(6),
  ]);

  // Derived operational counts
  const pendingInvites = allowlistRows.filter((row) => row.status === "invited");
  const studentCount = activeUserRows.filter((row) => row.role === "student").length;
  const teacherCount = activeUserRows.filter((row) => row.role === "teacher").length;

  const courseById = new Map(courseRows.map((c) => [c.id, c]));
  const missionCountsByCourse = new Map(missionCounts.map((m) => [m.courseId, m]));

  const batchCountByCourse = new Map<string, number>();
  const unassignedBatches: typeof batchRows = [];
  for (const batch of batchRows) {
    batchCountByCourse.set(batch.courseId, (batchCountByCourse.get(batch.courseId) ?? 0) + 1);
    if (!batch.teacherId) unassignedBatches.push(batch);
  }

  const enrollmentCountByCourse = new Map<string, number>();
  const batchCourseById = new Map(batchRows.map((b) => [b.id, b.courseId]));
  for (const row of enrollmentRows) {
    const courseId = batchCourseById.get(row.batchId);
    if (courseId) {
      enrollmentCountByCourse.set(courseId, (enrollmentCountByCourse.get(courseId) ?? 0) + 1);
    }
  }

  const totalPublishedMissions = missionCounts.reduce((sum, r) => sum + r.published, 0);
  const attentionTotal = unassignedBatches.length + pendingInvites.length;

  const firstName = user.displayName.trim().split(/\s+/)[0] || t("fallbackName");

  const moduleCards = [
    {
      key: "allowlist",
      href: "/admin/allowlist",
      icon: UserPlus,
      count: allowlistRows.length,
      iconTone: "bg-violet-50 text-violet-700",
    },
    {
      key: "users",
      href: "/admin/users",
      icon: Users,
      count: activeUserRows.length,
      iconTone: "bg-sky-50 text-sky-700",
    },
    {
      key: "courses",
      href: "/admin/courses",
      icon: BookOpen,
      count: courseRows.length,
      iconTone: "bg-teal-50 text-[#007A68]",
    },
    {
      key: "batches",
      href: "/admin/batches",
      icon: Layers,
      count: batchRows.length,
      iconTone: "bg-amber-50 text-amber-700",
    },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Executive Welcome Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wider text-violet-600 uppercase">
            {t("eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t("title", { name: firstName })}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            <Plus aria-hidden className="size-4 text-violet-600" />
            {t("quickNewCourse")}
          </Link>
          <Link
            href="/admin/allowlist"
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-violet-700 sm:hidden"
          >
            <UserPlus aria-hidden className="size-4" />
            {t("quickInviteEmail")}
          </Link>
        </div>
      </header>

      {/* 5 Executive KPI Metric Cards */}
      <section aria-label={t("statsHeading")}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          <li className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t("stats.allowlist")}</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <UserPlus aria-hidden className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNumber(allowlistRows.length, locale)}
            </p>
            <p
              className={`mt-1 text-[11px] font-medium ${
                pendingInvites.length > 0 ? "text-amber-700" : "text-slate-500"
              }`}
            >
              {t("kpiPendingInvites", { count: formatNumber(pendingInvites.length, locale) })}
            </p>
          </li>

          <li className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t("stats.users")}</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Users aria-hidden className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNumber(activeUserRows.length, locale)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              {t("kpiUserBreakdown", {
                students: studentCount,
                studentsFormatted: formatNumber(studentCount, locale),
                teachers: teacherCount,
                teachersFormatted: formatNumber(teacherCount, locale),
              })}
            </p>
          </li>

          <li className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t("stats.courses")}</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#009B85]">
                <BookOpen aria-hidden className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNumber(courseRows.length, locale)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              {t("kpiPublishedMissions", {
                count: totalPublishedMissions,
                countFormatted: formatNumber(totalPublishedMissions, locale),
              })}
            </p>
          </li>

          <li className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t("stats.batches")}</span>
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                  unassignedBatches.length > 0
                    ? "bg-amber-50 text-amber-700"
                    : "bg-indigo-50 text-indigo-600"
                }`}
              >
                <Layers aria-hidden className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNumber(batchRows.length, locale)}
            </p>
            <p
              className={`mt-1 text-[11px] font-medium ${
                unassignedBatches.length > 0 ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {unassignedBatches.length > 0
                ? t("kpiUnassignedBatches", {
                    count: formatNumber(unassignedBatches.length, locale),
                  })
                : t("kpiAllBatchesAssigned")}
            </p>
          </li>

          <li className="col-span-2 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{t("stats.enrollments")}</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <GraduationCap aria-hidden className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNumber(enrollmentRows.length, locale)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              {t("kpiActiveSeats")}
            </p>
          </li>
        </ul>
      </section>

      {/* Operational Command Center: Needs Attention + Management Modules */}
      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left: Operational Attention & Readiness */}
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle
                aria-hidden
                className={`size-4 ${attentionTotal > 0 ? "text-amber-500" : "text-emerald-500"}`}
              />
              {t("attentionHeading")}
            </h2>
            {attentionTotal > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                {formatNumber(attentionTotal, locale)}
              </span>
            ) : null}
          </div>

          {attentionTotal === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 aria-hidden className="size-6" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{t("allClearTitle")}</h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">{t("allClearSubtitle")}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {/* Unassigned Batches */}
              {unassignedBatches.length > 0 ? (
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold tracking-wide text-amber-700 uppercase">
                      {t("unassignedBatchesTitle", {
                        count: formatNumber(unassignedBatches.length, locale),
                      })}
                    </h3>
                    <Link
                      href="/admin/batches"
                      className="text-xs font-semibold text-violet-600 hover:underline"
                    >
                      {t("assignTeacherCta")}
                    </Link>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {unassignedBatches.slice(0, 4).map((batch) => {
                      const course = courseById.get(batch.courseId);
                      return (
                        <li
                          key={batch.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/40 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {batch.name}
                            </p>
                            {course ? (
                              <p className="truncate text-[11px] text-slate-500">
                                {pick(locale, { en: course.titleEn, bn: course.titleBn })}
                              </p>
                            ) : null}
                          </div>
                          <Link
                            href="/admin/batches"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:text-violet-700 hover:ring-violet-300"
                          >
                            {t("fixAction")}
                            <ArrowRight aria-hidden className="size-3" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {/* Pending Allowlist Invites */}
              {pendingInvites.length > 0 ? (
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                      {t("pendingInvitesTitle", {
                        count: formatNumber(pendingInvites.length, locale),
                      })}
                    </h3>
                    <Link
                      href="/admin/allowlist"
                      className="text-xs font-semibold text-violet-600 hover:underline"
                    >
                      {t("viewAllAction")}
                    </Link>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60">
                    {pendingInvites.slice(0, 5).map((entry) => (
                      <li
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {entry.displayName || entry.email}
                            </p>
                            <span className="rounded-md bg-violet-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                              {tRoles(entry.role)}
                            </span>
                          </div>
                          {entry.displayName ? (
                            <p className="truncate text-[11px] text-slate-500">{entry.email}</p>
                          ) : null}
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
                          <Clock aria-hidden className="size-3" />
                          {formatDate(entry.createdAt, locale)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Quick Management Modules (2x2 Grid) */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            {t("setupHeading")}
          </h2>
          <ul className="grid gap-3.5 sm:grid-cols-2">
            {moduleCards.map(({ key, href, icon: Icon, count, iconTone }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition outline-none hover:border-violet-300 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      aria-hidden
                      className={`flex size-9 items-center justify-center rounded-xl ${iconTone}`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      {formatNumber(count, locale)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    {t(`cards.${key}.title`)}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                    {t(`cards.${key}.description`)}
                  </p>
                  <span className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-violet-600">
                    {t(`cards.${key}.cta`)}
                    <ArrowRight
                      aria-hidden
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Bottom Two-Column Directory Snapshot: Courses & Recent Activity */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Left: Courses & Story Regions Directory */}
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen aria-hidden className="size-4 text-[#009B85]" />
              {t("coursesDirectoryHeading")}
            </h2>
            <Link
              href="/admin/courses"
              className="text-xs font-semibold text-violet-600 hover:underline"
            >
              {t("viewAllAction")}
            </Link>
          </div>

          {courseRows.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-xs text-slate-500">{t("coursesDirectoryEmpty")}</p>
              <Link
                href="/admin/courses"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
              >
                <Plus aria-hidden className="size-3.5" />
                {t("quickNewCourse")}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {courseRows.map((course) => {
                const mc = missionCountsByCourse.get(course.id) ?? { total: 0, published: 0 };
                const batchTotal = batchCountByCourse.get(course.id) ?? 0;
                const studentTotal = enrollmentCountByCourse.get(course.id) ?? 0;

                return (
                  <li
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {pick(locale, { en: course.titleEn, bn: course.titleBn })}
                        </p>
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-[#007A68]">
                          {pick(locale, { en: course.regionNameEn, bn: course.regionNameBn })}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {t("courseRowMeta", {
                          batches: batchTotal,
                          batchesFormatted: formatNumber(batchTotal, locale),
                          students: studentTotal,
                          studentsFormatted: formatNumber(studentTotal, locale),
                          published: formatNumber(mc.published, locale),
                          total: formatNumber(mc.total, locale),
                        })}
                      </p>
                    </div>
                    <Link
                      href={`/admin/courses/${course.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-violet-300 hover:text-violet-700"
                    >
                      {t("openAction")}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Recent Audit Activity */}
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity aria-hidden className="size-4 text-violet-600" />
              {t("recentActivityHeading")}
            </h2>
            <span className="text-[11px] font-medium text-slate-500">
              {t("recentActivityLimit")}
            </span>
          </div>

          {recentAuditRows.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              {t("recentActivityEmpty")}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentAuditRows.map((row) => {
                const auditKey = toAuditKey(row.action);
                const label = auditKey ? t(`auditActions.${auditKey}`) : row.action;
                const actorLabel =
                  row.actorName || row.actorEmail || t("auditSystemActor");

                return (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{label}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {actorLabel}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {formatDate(row.createdAt, locale)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

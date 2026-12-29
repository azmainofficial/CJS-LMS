import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CalendarClock,
  ClipboardCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { ParentLinkManager } from "@/components/parent/parent-link-manager";
import { RosterActions } from "@/components/teacher/roster-actions";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import {
  attendance,
  badges,
  batches,
  courses,
  enrollments,
  missions,
  parentReportLinks,
  quizAttempts,
  quizzes,
  studentMissionState,
  submissions,
  users,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherBatch } from "@/lib/dal";
import { todayInSchoolTimezone } from "@/lib/dates";
import { formatNumber, pick } from "@/lib/i18n";
import { levelForXp } from "@/lib/levels";
import { applyDueMissionSchedulesForBatch } from "@/lib/schedules";

type PageProps = {
  params: Promise<{ batchId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TeacherBatch");
  return { title: t("metaTitle") };
}

export default async function TeacherBatchOverviewPage({ params }: PageProps) {
  const { batchId } = await params;
  await requireTeacherBatch(batchId);
  await applyDueMissionSchedulesForBatch(batchId);

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("TeacherBatch");
  const db = getDb();

  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId))
    .limit(1);
  if (!batch) notFound();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, batch.courseId))
    .limit(1);
  if (!course) notFound();

  const studentRows = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      xp: users.xp,
      avatar: users.avatar,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(and(eq(enrollments.batchId, batch.id), isNull(enrollments.removedAt)))
    .orderBy(asc(users.displayName), asc(users.email));

  const studentIds = studentRows.map((s) => s.id);

  // v2.2: active parent report links for this batch, grouped per student (no N+1 auth checks).
  const now = new Date();
  const activeReportLinks =
    studentIds.length > 0
      ? await db
          .select({
            id: parentReportLinks.id,
            studentId: parentReportLinks.studentId,
            createdAt: parentReportLinks.createdAt,
            expiresAt: parentReportLinks.expiresAt,
          })
          .from(parentReportLinks)
          .where(
            and(
              eq(parentReportLinks.batchId, batch.id),
              inArray(parentReportLinks.studentId, studentIds),
              isNull(parentReportLinks.revokedAt),
              gt(parentReportLinks.expiresAt, now),
            ),
          )
          .orderBy(desc(parentReportLinks.createdAt))
      : [];
  const reportLinksByStudent = new Map<
    string,
    { id: string; createdAt: string; expiresAt: string }[]
  >();
  for (const link of activeReportLinks) {
    const list = reportLinksByStudent.get(link.studentId) ?? [];
    list.push({
      id: link.id,
      createdAt: link.createdAt.toISOString(),
      expiresAt: link.expiresAt.toISOString(),
    });
    reportLinksByStudent.set(link.studentId, list);
  }

  const publishedMissions = await db
    .select({
      id: missions.id,
      position: missions.position,
      titleEn: missions.titleEn,
      titleBn: missions.titleBn,
    })
    .from(missions)
    .where(and(eq(missions.courseId, course.id), eq(missions.status, "published")))
    .orderBy(asc(missions.position));

  const missionIds = publishedMissions.map((m) => m.id);

  const missionStates =
    studentIds.length > 0 && missionIds.length > 0
      ? await db
          .select({
            studentId: studentMissionState.studentId,
            missionId: studentMissionState.missionId,
            status: studentMissionState.status,
          })
          .from(studentMissionState)
          .where(
            and(
              inArray(studentMissionState.studentId, studentIds),
              inArray(studentMissionState.missionId, missionIds),
            ),
          )
      : [];

  const pendingSubs =
    studentIds.length > 0 && missionIds.length > 0
      ? await db
          .select({
            id: submissions.id,
            studentId: submissions.studentId,
            missionId: submissions.missionId,
            createdAt: submissions.createdAt,
          })
          .from(submissions)
          .where(
            and(
              eq(submissions.status, "submitted"),
              inArray(submissions.studentId, studentIds),
              inArray(submissions.missionId, missionIds),
            ),
          )
          .orderBy(desc(submissions.createdAt))
      : [];

  // Failed quiz attempts count per student across this course
  const courseQuizzes =
    missionIds.length > 0
      ? await db
          .select({ id: quizzes.id })
          .from(quizzes)
          .where(inArray(quizzes.missionId, missionIds))
      : [];
  const quizIds = courseQuizzes.map((q) => q.id);

  const attemptsRows =
    studentIds.length > 0 && quizIds.length > 0
      ? await db
          .select({
            studentId: quizAttempts.studentId,
            passed: quizAttempts.passed,
            submittedAt: quizAttempts.submittedAt,
          })
          .from(quizAttempts)
          .where(
            and(
              inArray(quizAttempts.studentId, studentIds),
              inArray(quizAttempts.quizId, quizIds),
            ),
          )
      : [];

  const failedAttemptsByStudent = new Map<string, number>();
  const totalAttemptsByStudent = new Map<string, number>();
  for (const a of attemptsRows) {
    if (!a.submittedAt) continue;
    totalAttemptsByStudent.set(a.studentId, (totalAttemptsByStudent.get(a.studentId) ?? 0) + 1);
    if (!a.passed) {
      failedAttemptsByStudent.set(
        a.studentId,
        (failedAttemptsByStudent.get(a.studentId) ?? 0) + 1,
      );
    }
  }

  // Latest attendance date for this batch + today's absences
  const todayStr = todayInSchoolTimezone();
  const [latestDateRow] = await db
    .select({ classDate: attendance.classDate })
    .from(attendance)
    .where(eq(attendance.batchId, batch.id))
    .orderBy(desc(attendance.classDate))
    .limit(1);

  const latestAbsences = latestDateRow
    ? await db
        .select({ studentId: attendance.studentId, classDate: attendance.classDate })
        .from(attendance)
        .where(
          and(
            eq(attendance.batchId, batch.id),
            eq(attendance.classDate, latestDateRow.classDate),
            eq(attendance.status, "absent"),
          ),
        )
    : [];

  const todayAbsentSet = new Set(
    latestDateRow?.classDate === todayStr ? latestAbsences.map((a) => a.studentId) : [],
  );

  const teacherBadges = await db
    .select({ id: badges.id, titleEn: badges.titleEn, titleBn: badges.titleBn })
    .from(badges)
    .where(and(eq(badges.category, "teacher"), eq(badges.isActive, true)))
    .orderBy(asc(badges.sortOrder));

  const studentById = new Map(studentRows.map((s) => [s.id, s]));
  const missionById = new Map(publishedMissions.map((m) => [m.id, m]));

  const strugglingStudents = studentRows.filter(
    (s) => (failedAttemptsByStudent.get(s.id) ?? 0) >= 2,
  );
  const absentStudents = latestAbsences
    .map((a) => studentById.get(a.studentId))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const hasNeedsAttention =
    pendingSubs.length > 0 || strugglingStudents.length > 0 || absentStudents.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/teacher"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToTeacher")}
          </Link>
          <p className="mt-2 text-xs font-bold text-primary">
            {pick(locale, { en: course.titleEn, bn: course.titleBn })}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight">{batch.name}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/teacher/batches/${batch.id}/attendance`}
            className={buttonVariants({ size: "sm", className: "rounded-full font-bold" })}
          >
            <CalendarCheck2 aria-hidden className="size-4" />
            {t("takeAttendance")}
          </Link>
          <Link
            href={`/teacher/batches/${batch.id}/schedule`}
            className={buttonVariants({
              size: "sm",
              variant: "outline",
              className: "rounded-full font-semibold",
            })}
          >
            <CalendarClock aria-hidden className="size-4" />
            {t("scheduleLink")}
          </Link>
          <Link
            href={`/teacher/batches/${batch.id}/insights`}
            className={buttonVariants({
              size: "sm",
              variant: "outline",
              className: "rounded-full font-semibold",
            })}
          >
            <BarChart3 aria-hidden className="size-4" />
            {t("insightsLink")}
          </Link>
          <Link
            href={`/teacher/batches/${batch.id}/goals`}
            className={buttonVariants({
              size: "sm",
              variant: "outline",
              className: "rounded-full font-semibold",
            })}
          >
            <Target aria-hidden className="size-4" />
            {t("goalsLink")}
          </Link>
          <Link
            href={`/teacher/courses/${course.id}/missions`}
            className={buttonVariants({
              size: "sm",
              variant: "outline",
              className: "rounded-full font-semibold",
            })}
          >
            {t("courseMissions")}
          </Link>
        </div>
      </div>

      {/* Needs Attention Box */}
      <section className="space-y-4 rounded-3xl border-2 border-amber-500/30 bg-amber-500/5 p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-extrabold">
          <AlertTriangle aria-hidden className="size-5 text-amber-700" />
          {t("needsAttentionHeading")}
        </h2>

        {!hasNeedsAttention ? (
          <p className="text-xs font-medium text-muted-foreground">{t("allClear")}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {/* Pending submissions */}
            <div className="rounded-2xl border bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-primary">
                <ClipboardCheck aria-hidden className="size-4" />
                {t("pendingReviews", { count: formatNumber(pendingSubs.length, locale) })}
              </p>
              {pendingSubs.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">{t("none")}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {pendingSubs.slice(0, 5).map((sub) => {
                    const st = studentById.get(sub.studentId);
                    const m = missionById.get(sub.missionId);
                    return (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-semibold">
                          {st?.displayName || st?.email} (Ch.{" "}
                          {m ? formatNumber(m.position, locale) : "?"})
                        </span>
                        <Link
                          href={`/teacher/submissions/${sub.id}`}
                          className="inline-flex shrink-0 items-center gap-0.5 font-bold text-primary hover:underline"
                        >
                          {t("review")}
                          <ArrowRight aria-hidden className="size-3" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Multiple failed quiz attempts */}
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs font-extrabold text-amber-700 dark:text-amber-400">
                {t("quizRetries", { count: formatNumber(strugglingStudents.length, locale) })}
              </p>
              {strugglingStudents.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">{t("none")}</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {strugglingStudents.map((st) => (
                    <li key={st.id} className="flex justify-between gap-2">
                      <span className="truncate font-semibold">
                        {st.displayName || st.email}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {t("failedCount", {
                          count: formatNumber(failedAttemptsByStudent.get(st.id) ?? 0, locale),
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recent absences */}
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs font-extrabold text-destructive">
                {t("recentAbsences", {
                  count: formatNumber(absentStudents.length, locale),
                })}
              </p>
              {absentStudents.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">{t("none")}</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {absentStudents.map((st) => (
                    <li key={st.id} className="truncate font-semibold">
                      {st.displayName || st.email}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Visual Student Roster */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold tracking-tight">
          {t("rosterHeading", { count: formatNumber(studentRows.length, locale) })}
        </h2>

        {studentRows.length === 0 ? (
          <div className="rounded-3xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
            {t("emptyRoster")}
          </div>
        ) : (
          <ul className="space-y-3">
            {studentRows.map((st) => {
              const stStates = new Map(
                missionStates
                  .filter((ms) => ms.studentId === st.id)
                  .map((ms) => [ms.missionId, ms.status]),
              );
              const completedCount = publishedMissions.filter(
                (m) => stStates.get(m.id) === "completed",
              ).length;
              const nextLocked =
                publishedMissions.find((m) => (stStates.get(m.id) ?? "locked") === "locked") ??
                null;
              const quizTries = totalAttemptsByStudent.get(st.id) ?? 0;

              return (
                <li
                  key={st.id}
                  className="space-y-3 rounded-2xl border bg-card p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <AvatarRenderer avatar={st.avatar} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold">
                          {st.displayName || st.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("studentStats", {
                            completed: formatNumber(completedCount, locale),
                            total: formatNumber(publishedMissions.length, locale),
                            attempts: formatNumber(quizTries, locale),
                          })}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <Sparkles aria-hidden className="size-3" />
                      {t("levelXp", {
                        level: formatNumber(levelForXp(st.xp), locale),
                        xp: formatNumber(st.xp, locale),
                      })}
                    </span>
                  </div>

                  <RosterActions
                    batchId={batch.id}
                    studentId={st.id}
                    nextLockedMission={nextLocked}
                    teacherBadges={teacherBadges}
                    isAbsentToday={todayAbsentSet.has(st.id)}
                  />

                  <ParentLinkManager
                    studentId={st.id}
                    batchId={batch.id}
                    initialLinks={reportLinksByStudent.get(st.id) ?? []}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

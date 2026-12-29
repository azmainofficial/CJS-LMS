import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { AlertCircle, ArrowLeft, BarChart3, CheckCircle2, Layers } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CsvExportButton } from "@/components/teacher/csv-export-button";
import { getDb } from "@/db";
import {
  batches,
  courses,
  enrollments,
  missions,
  quizAttempts,
  quizQuestions,
  quizzes,
  studentMissionState,
  users,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherBatch } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";
import { levelForXp } from "@/lib/levels";

type PageProps = {
  params: Promise<{ batchId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TeacherInsights");
  return { title: t("metaTitle") };
}

export default async function TeacherBatchInsightsPage({ params }: PageProps) {
  const { batchId } = await params;
  await requireTeacherBatch(batchId);

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("TeacherInsights");
  const db = getDb();

  const [batch] = await db.select().from(batches).where(eq(batches.id, batchId)).limit(1);
  if (!batch) notFound();

  const [course] = await db.select().from(courses).where(eq(courses.id, batch.courseId)).limit(1);
  if (!course) notFound();

  const [studentRows, publishedMissions] = await Promise.all([
    db
      .select({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        xp: users.xp,
        coins: users.coins,
      })
      .from(enrollments)
      .innerJoin(users, eq(enrollments.studentId, users.id))
      .where(and(eq(enrollments.batchId, batch.id), isNull(enrollments.removedAt)))
      .orderBy(asc(users.displayName), asc(users.email)),
    db
      .select({
        id: missions.id,
        position: missions.position,
        titleEn: missions.titleEn,
        titleBn: missions.titleBn,
      })
      .from(missions)
      .where(and(eq(missions.courseId, course.id), eq(missions.status, "published")))
      .orderBy(asc(missions.position)),
  ]);

  const studentIds = studentRows.map((s) => s.id);
  const missionIds = publishedMissions.map((m) => m.id);

  const [states, quizRows] = await Promise.all([
    studentIds.length > 0 && missionIds.length > 0
      ? db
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
      : Promise.resolve([]),
    missionIds.length > 0
      ? db
          .select({ id: quizzes.id, missionId: quizzes.missionId })
          .from(quizzes)
          .where(inArray(quizzes.missionId, missionIds))
      : Promise.resolve([]),
  ]);

  const quizIds = quizRows.map((q) => q.id);
  const [questionRows, attemptRows] = await Promise.all([
    quizIds.length > 0
      ? db
          .select({
            id: quizQuestions.id,
            quizId: quizQuestions.quizId,
            promptEn: quizQuestions.promptEn,
            promptBn: quizQuestions.promptBn,
            correctIndex: quizQuestions.correctIndex,
          })
          .from(quizQuestions)
          .where(inArray(quizQuestions.quizId, quizIds))
      : Promise.resolve([]),
    studentIds.length > 0 && quizIds.length > 0
      ? db
          .select({
            studentId: quizAttempts.studentId,
            quizId: quizAttempts.quizId,
            presented: quizAttempts.presented,
            answers: quizAttempts.answers,
            scorePercent: quizAttempts.scorePercent,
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
      : Promise.resolve([]),
  ]);

  // 1. Chapter completion funnel
  const completedByMission = new Map<string, number>();
  const unlockedByMission = new Map<string, number>();
  const completedByStudent = new Map<string, number>();
  for (const s of states) {
    if (s.status === "completed") {
      completedByMission.set(s.missionId, (completedByMission.get(s.missionId) ?? 0) + 1);
      completedByStudent.set(s.studentId, (completedByStudent.get(s.studentId) ?? 0) + 1);
    }
    if (s.status === "completed" || s.status === "available") {
      unlockedByMission.set(s.missionId, (unlockedByMission.get(s.missionId) ?? 0) + 1);
    }
  }

  // 2. Quiz analytics & per-question miss rates
  const submittedAttempts = attemptRows.filter((a) => a.submittedAt !== null);
  const passedAttempts = submittedAttempts.filter((a) => a.passed).length;
  const passRate =
    submittedAttempts.length > 0
      ? Math.round((passedAttempts / submittedAttempts.length) * 100)
      : 0;
  const avgScore =
    submittedAttempts.length > 0
      ? Math.round(
          submittedAttempts.reduce((sum, a) => sum + (a.scorePercent ?? 0), 0) /
            submittedAttempts.length,
        )
      : 0;

  const attemptsByStudent = new Map<string, number>();
  const questionById = new Map(questionRows.map((q) => [q.id, q]));
  const questionStats = new Map<string, { total: number; missed: number }>();

  for (const att of submittedAttempts) {
    attemptsByStudent.set(att.studentId, (attemptsByStudent.get(att.studentId) ?? 0) + 1);
    if (!att.answers) continue;
    const optionOrderByQ = new Map(att.presented.map((p) => [p.questionId, p.optionOrder]));
    for (const ans of att.answers) {
      const q = questionById.get(ans.questionId);
      const order = optionOrderByQ.get(ans.questionId);
      if (!q || !order) continue;
      const originalIndex = order[ans.selectedIndex];
      const cur = questionStats.get(q.id) ?? { total: 0, missed: 0 };
      cur.total += 1;
      if (originalIndex !== q.correctIndex) cur.missed += 1;
      questionStats.set(q.id, cur);
    }
  }

  const topMissedQuestions = Array.from(questionStats.entries())
    .map(([qId, stat]) => {
      const q = questionById.get(qId)!;
      const missPct = stat.total > 0 ? Math.round((stat.missed / stat.total) * 100) : 0;
      return {
        id: qId,
        prompt: pick(locale, { en: q.promptEn, bn: q.promptBn }),
        total: stat.total,
        missed: stat.missed,
        missPct,
      };
    })
    .filter((q) => q.missed > 0)
    .sort((a, b) => b.missPct - a.missPct || b.missed - a.missed)
    .slice(0, 6);

  const csvRows = studentRows.map((s) => [
    s.displayName || s.email,
    s.email,
    levelForXp(s.xp),
    s.xp,
    s.coins,
    completedByStudent.get(s.id) ?? 0,
    publishedMissions.length,
    attemptsByStudent.get(s.id) ?? 0,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href={`/teacher/batches/${batch.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToBatch")}
          </Link>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-[#007A68]">
              <BarChart3 aria-hidden className="size-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {t("heading", { batch: batch.name })}
              </h1>
              <p className="text-xs text-slate-500">
                {pick(locale, { en: course.titleEn, bn: course.titleBn })}
              </p>
            </div>
          </div>
        </div>

        <CsvExportButton
          filename={`${batch.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-insights.csv`}
          headers={[
            "Student",
            "Email",
            "Level",
            "XP",
            "Coins",
            "Completed Chapters",
            "Total Chapters",
            "Quiz Attempts",
          ]}
          rows={csvRows}
          label={t("exportCsv")}
        />
      </div>

      {/* 3 Executive Quiz KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{t("kpiAttempts")}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatNumber(submittedAttempts.length, locale)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{t("kpiPassRate")}</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatNumber(passRate, locale)}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{t("kpiAvgScore")}</p>
          <p className="mt-2 text-2xl font-bold text-[#007A68]">
            {formatNumber(avgScore, locale)}%
          </p>
        </div>
      </section>

      {/* Two-Column Analytics Grid */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Chapter Completion Funnel */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Layers aria-hidden className="size-4 text-[#007A68]" />
            {t("funnelHeading")}
          </h2>

          {publishedMissions.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">{t("noChapters")}</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {publishedMissions.map((m) => {
                const done = completedByMission.get(m.id) ?? 0;
                const open = unlockedByMission.get(m.id) ?? 0;
                const total = studentRows.length;
                const donePct = total > 0 ? Math.round((done / total) * 100) : 0;

                return (
                  <li key={m.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-slate-900">
                        {formatNumber(m.position, locale)}.{" "}
                        {pick(locale, { en: m.titleEn, bn: m.titleBn })}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-500">
                        {t("funnelStats", {
                          done: formatNumber(done, locale),
                          open: formatNumber(open, locale),
                          total: formatNumber(total, locale),
                        })}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#007A68] transition-all"
                        style={{ width: `${donePct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Most-Missed Quiz Questions */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <AlertCircle aria-hidden className="size-4 text-amber-500" />
            {t("missedHeading")}
          </h2>

          {topMissedQuestions.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-6 text-center">
              <CheckCircle2 aria-hidden className="size-8 text-emerald-500" />
              <p className="mt-2 text-xs font-semibold text-slate-600">{t("noMissedQuestions")}</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {topMissedQuestions.map((q) => (
                <li key={q.id} className="flex items-start justify-between gap-3 py-3">
                  <p className="text-xs font-medium leading-relaxed text-slate-800">{q.prompt}</p>
                  <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    {t("missRateBadge", {
                      pct: formatNumber(q.missPct, locale),
                      missed: formatNumber(q.missed, locale),
                      total: formatNumber(q.total, locale),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

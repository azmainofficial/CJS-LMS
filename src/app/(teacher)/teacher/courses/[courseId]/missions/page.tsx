import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { ArrowLeft, CheckCircle2, Eye, FileEdit, HelpCircle, PlayCircle, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { courses, missions, quizQuestions, quizzes, theoryVideos } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherCourse } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MissionList");
  return { title: t("metaTitle") };
}

export default async function CourseMissionsPage({ params }: PageProps) {
  const { courseId } = await params;
  await requireTeacherCourse(courseId);

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("MissionList");
  const db = getDb();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) notFound();

  const missionRows = await db
    .select()
    .from(missions)
    .where(eq(missions.courseId, course.id))
    .orderBy(asc(missions.position));

  const videoRows = await db
    .select({ missionId: theoryVideos.missionId })
    .from(theoryVideos);
  const hasVideoSet = new Set(videoRows.map((v) => v.missionId));

  const quizCounts = await db
    .select({
      missionId: quizzes.missionId,
      questionCount: sql<number>`count(${quizQuestions.id})::int`,
    })
    .from(quizzes)
    .leftJoin(quizQuestions, eq(quizQuestions.quizId, quizzes.id))
    .groupBy(quizzes.missionId);
  const quizCountByMission = new Map(quizCounts.map((q) => [q.missionId, q.questionCount]));

  const courseTitle = pick(locale, { en: course.titleEn, bn: course.titleBn });
  const regionName = pick(locale, { en: course.regionNameEn, bn: course.regionNameBn });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/teacher"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToCourses")}
          </Link>
          <p className="mt-2 text-xs font-semibold text-primary">{regionName}</p>
          <h1 className="text-2xl font-extrabold tracking-tight">{courseTitle}</h1>
        </div>
        <Link
          href={`/teacher/courses/${course.id}/missions/new`}
          className={buttonVariants({ className: "rounded-full" })}
        >
          <Plus aria-hidden className="size-4" />
          {t("newMission")}
        </Link>
      </div>

      {missionRows.length === 0 ? (
        <section className="rounded-3xl border border-dashed bg-card p-8 text-center">
          <h2 className="text-lg font-bold">{t("emptyTitle")}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {t("emptySubtitle")}
          </p>
          <Link
            href={`/teacher/courses/${course.id}/missions/new`}
            className={buttonVariants({ className: "mt-4 rounded-full" })}
          >
            <Plus aria-hidden className="size-4" />
            {t("createFirstMission")}
          </Link>
        </section>
      ) : (
        <ol className="space-y-3">
          {missionRows.map((m) => {
            const title = pick(locale, { en: m.titleEn, bn: m.titleBn });
            const hasVideo = hasVideoSet.has(m.id);
            const qCount = quizCountByMission.get(m.id) ?? 0;

            return (
              <li
                key={m.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {formatNumber(m.position, locale)}
                    </span>
                    <span
                      className={
                        m.status === "published"
                          ? "inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                          : "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400"
                      }
                    >
                      {m.status === "published" ? (
                        <CheckCircle2 aria-hidden className="size-3" />
                      ) : null}
                      {t(`status.${m.status}`)}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {t("xpLabel", { xp: formatNumber(m.xpReward, locale) })}
                    </span>
                  </div>

                  <h2 className="mt-2 truncate text-base font-bold">{title}</h2>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <PlayCircle aria-hidden className="size-3.5" />
                      {hasVideo ? t("videoAdded") : t("videoMissing")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle aria-hidden className="size-3.5" />
                      {t("quizCount", { count: formatNumber(qCount, locale) })}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href={`/teacher/courses/${course.id}/missions/${m.id}/preview`}
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                      className: "rounded-xl",
                    })}
                  >
                    <Eye aria-hidden className="size-3.5" />
                    {t("preview")}
                  </Link>
                  <Link
                    href={`/teacher/courses/${course.id}/missions/${m.id}/edit`}
                    className={buttonVariants({ size: "sm", className: "rounded-xl" })}
                  >
                    <FileEdit aria-hidden className="size-3.5" />
                    {t("edit")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

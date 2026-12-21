import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, Bot, FileEdit, PlayCircle, Sparkles, Wrench } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { MissionPreviewQuiz } from "@/components/teacher/mission-preview-quiz";
import { buttonVariants } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherCourse } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";
import { loadMissionEditorData } from "@/lib/teacher/missions";
import { formatDurationSeconds, toNoCookieEmbedUrl } from "@/lib/youtube";

type PageProps = {
  params: Promise<{ courseId: string; missionId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MissionPreview");
  return { title: t("metaTitle") };
}

export default async function PreviewMissionPage({ params }: PageProps) {
  const { courseId, missionId } = await params;
  await requireTeacherCourse(courseId);

  const data = await loadMissionEditorData(courseId, missionId);
  if (!data) notFound();

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("MissionPreview");

  const title = pick(locale, { en: data.mission.titleEn, bn: data.mission.titleBn });
  const storyIntro = pick(locale, {
    en: data.mission.storyIntroEn,
    bn: data.mission.storyIntroBn,
  });
  const storyOutro = pick(locale, {
    en: data.mission.storyOutroEn,
    bn: data.mission.storyOutroBn,
  });
  const physicalTask = pick(locale, {
    en: data.mission.physicalTaskEn,
    bn: data.mission.physicalTaskBn,
  });
  const keyTakeaway = pick(locale, {
    en: data.mission.keyTakeawayEn,
    bn: data.mission.keyTakeawayBn,
  });
  const matchedBadge = data.availableBadges.find((b) => b.id === data.mission.badgeId);

  return (
    <div className="space-y-6">
      {/* Preview banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <Sparkles aria-hidden className="size-4" />
          <span>{t("banner", { status: data.mission.status })}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/teacher/courses/${courseId}/missions`}
            className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-xl" })}
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToMissions")}
          </Link>
          <Link
            href={`/teacher/courses/${courseId}/missions/${missionId}/edit`}
            className={buttonVariants({ size: "sm", className: "rounded-xl" })}
          >
            <FileEdit aria-hidden className="size-3.5" />
            {t("backToEditor")}
          </Link>
        </div>
      </div>

      {/* Header */}
      <header className="rounded-3xl border bg-card p-6 shadow-xs">
        <p className="text-xs font-semibold text-primary">
          {pick(locale, { en: data.course.regionNameEn, bn: data.course.regionNameBn })} •{" "}
          {t("chapter", { number: formatNumber(data.mission.position, locale) })}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      </header>

      {/* Step 1: Story Intro */}
      <section className="rounded-3xl border bg-card p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Bot aria-hidden className="size-5 text-primary" />
          {t("step1Heading")}
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {storyIntro || t("emptyField")}
        </p>
      </section>

      {/* Step 2: Theory Video & Pause Points */}
      <section className="space-y-4 rounded-3xl border bg-card p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <PlayCircle aria-hidden className="size-5 text-primary" />
          {t("step2Heading")}
        </h2>

        {data.video ? (
          <>
            <div className="aspect-video overflow-hidden rounded-2xl border bg-black">
              <iframe
                src={toNoCookieEmbedUrl(data.video.youtubeVideoId)}
                title={title}
                className="size-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("videoDuration", {
                duration: formatDurationSeconds(data.video.durationSeconds),
                count: formatNumber(data.pausePoints.length, locale),
              })}
            </p>
            {data.pausePoints.length > 0 ? (
              <ul className="space-y-2">
                {data.pausePoints.map((pp) => (
                  <li key={pp.id} className="rounded-xl border bg-muted/30 p-3 text-xs">
                    <span className="font-bold text-primary">
                      {formatDurationSeconds(pp.timestampSeconds)}
                    </span>{" "}
                    — {pick(locale, { en: pp.promptEn, bn: pp.promptBn })}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noVideoYet")}</p>
        )}
      </section>

      {/* Step 3: Quiz Preview */}
      <section className="space-y-4 rounded-3xl border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">{t("step3Heading")}</h2>
          {data.quiz ? (
            <span className="rounded-full bg-primary/10 px-3 py-0.5 text-xs font-semibold text-primary">
              {t("passMark", { percent: formatNumber(data.quiz.passPercent, locale) })}
            </span>
          ) : null}
        </div>

        {data.questions.length > 0 ? (
          <MissionPreviewQuiz
            questions={data.questions.map((q) => ({
              id: q.id,
              prompt: pick(locale, { en: q.promptEn, bn: q.promptBn }),
              options: q.options.map((o) => pick(locale, o)),
              hint: pick(locale, { en: q.hintEn, bn: q.hintBn }),
            }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t("noQuizYet")}</p>
        )}
      </section>

      {/* Step 4: Physical Task */}
      <section className="rounded-3xl border bg-card p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Wrench aria-hidden className="size-5 text-primary" />
          {t("step4Heading")}
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {physicalTask || t("emptyField")}
        </p>
        {keyTakeaway ? (
          <div className="mt-4 rounded-2xl bg-primary/5 p-4 text-xs leading-relaxed">
            <span className="font-bold text-primary">{t("keyTakeawayLabel")}: </span>
            {keyTakeaway}
          </div>
        ) : null}
      </section>

      {/* Step 5: Story Outro & Rewards */}
      <section className="rounded-3xl border bg-card p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Award aria-hidden className="size-5 text-primary" />
          {t("step5Heading")}
        </h2>
        {storyOutro ? (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {storyOutro}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            +{formatNumber(data.mission.xpReward, locale)} XP
          </span>
          {matchedBadge ? (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-400">
              🏅 {pick(locale, { en: matchedBadge.titleEn, bn: matchedBadge.titleBn })}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  );
}

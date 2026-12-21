import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { MissionEditor } from "@/components/teacher/mission-editor";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherCourse } from "@/lib/dal";
import { pick } from "@/lib/i18n";
import { loadMissionEditorData } from "@/lib/teacher/missions";

type PageProps = {
  params: Promise<{ courseId: string; missionId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MissionEditor");
  return { title: t("metaTitle") };
}

export default async function EditMissionPage({ params }: PageProps) {
  const { courseId, missionId } = await params;
  await requireTeacherCourse(courseId);

  const data = await loadMissionEditorData(courseId, missionId);
  if (!data) notFound();

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("MissionEditor");

  return (
    <div className="space-y-4">
      <Link
        href={`/teacher/courses/${courseId}/missions`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-3.5" />
        {t("backToMissions")}
      </Link>

      <MissionEditor
        courseId={data.course.id}
        courseTitle={pick(locale, { en: data.course.titleEn, bn: data.course.titleBn })}
        mission={{
          id: data.mission.id,
          position: data.mission.position,
          status: data.mission.status,
          titleEn: data.mission.titleEn,
          titleBn: data.mission.titleBn,
          storyIntroEn: data.mission.storyIntroEn,
          storyIntroBn: data.mission.storyIntroBn,
          storyOutroEn: data.mission.storyOutroEn,
          storyOutroBn: data.mission.storyOutroBn,
          physicalTaskEn: data.mission.physicalTaskEn,
          physicalTaskBn: data.mission.physicalTaskBn,
          keyTakeawayEn: data.mission.keyTakeawayEn,
          keyTakeawayBn: data.mission.keyTakeawayBn,
          xpReward: data.mission.xpReward,
          badgeId: data.mission.badgeId,
        }}
        video={
          data.video
            ? {
                youtubeVideoId: data.video.youtubeVideoId,
                durationSeconds: data.video.durationSeconds,
              }
            : null
        }
        pausePoints={data.pausePoints.map((p) => ({
          timestampSeconds: p.timestampSeconds,
          promptEn: p.promptEn,
          promptBn: p.promptBn,
          options: p.options,
          correctIndex: p.correctIndex,
          explanationEn: p.explanationEn ?? "",
          explanationBn: p.explanationBn ?? "",
        }))}
        quiz={
          data.quiz
            ? {
                passPercent: data.quiz.passPercent,
                shuffleQuestions: data.quiz.shuffleQuestions,
                shuffleOptions: data.quiz.shuffleOptions,
              }
            : null
        }
        questions={data.questions.map((q) => ({
          promptEn: q.promptEn,
          promptBn: q.promptBn,
          options: q.options,
          correctIndex: q.correctIndex,
          hintEn: q.hintEn,
          hintBn: q.hintBn,
        }))}
        availableBadges={data.availableBadges.map((b) => ({
          id: b.id,
          titleEn: b.titleEn,
          titleBn: b.titleBn,
          category: b.category,
        }))}
      />
    </div>
  );
}

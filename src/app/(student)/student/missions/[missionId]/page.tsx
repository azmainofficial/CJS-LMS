import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  HelpCircle,
  Lock,
  PlayCircle,
  Puzzle,
  Sparkles,
  Wrench,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { RobotMascot } from "@/components/game/robot-mascot";
import { ScrollQuestRail, ScrollStage } from "@/components/game/scroll-quest-track";
import { MiniActivityPlayer } from "@/components/mini-activities/mini-activity-player";
import { SubmissionPanel } from "@/components/mission/submission-panel";
import { UnlockCelebration } from "@/components/mission/unlock-celebration";
import { QuizRunner } from "@/components/quiz/quiz-runner";
import { YouTubePausePlayer } from "@/components/video/youtube-pause-player";
import { getDb } from "@/db";
import {
  courses,
  miniActivities,
  miniActivityAttempts,
  missions,
  pausePointAnswers,
  pausePoints,
  quizAttempts,
  quizzes,
  studentMissionState,
  submissionMedia,
  submissions,
  theoryVideos,
  videoProgress,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { hasStudentMissionAccess, requireRole } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";
import { toMiniActivityPlayView } from "@/lib/mini-activities";
import { isUuid } from "@/lib/uuid";

type PageProps = {
  params: Promise<{ missionId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StudentMission");
  return { title: t("metaTitle") };
}

export default async function StudentMissionPage({ params }: PageProps) {
  const { missionId } = await params;
  const student = await requireRole("student");
  if (!isUuid(missionId)) notFound();

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("StudentMission");
  const db = getDb();

  const [mission] = await db
    .select()
    .from(missions)
    .where(and(eq(missions.id, missionId), eq(missions.status, "published")))
    .limit(1);
  if (!mission) notFound();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, mission.courseId))
    .limit(1);
  if (!course) notFound();

  const [state] = await db
    .select()
    .from(studentMissionState)
    .where(
      and(
        eq(studentMissionState.studentId, student.id),
        eq(studentMissionState.missionId, mission.id),
      ),
    )
    .limit(1);

  const hasAccess = await hasStudentMissionAccess(student.id, mission.id);

  // Server-gated locked mission screen (docs/08 §6.1)
  if (!hasAccess || !state || state.status === "locked") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pt-12 pb-28">
        <div className="rbx-panel rounded-3xl p-8 text-center">
          <span
            aria-hidden
            className="mx-auto flex size-20 items-center justify-center rounded-full border-2 border-white bg-white/80 text-[#F59E0B] shadow-md"
          >
            <Lock className="size-9" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-[#0F274A]">{t("lockedTitle")}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-[#47648A]">
            {t("lockedSubtitle")}
          </p>
          <Link
            href={`/student/courses/${course.slug}`}
            className="rbx-btn-blue mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-black"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("backToStoryMap")}
          </Link>
        </div>
      </div>
    );
  }

  // Load video, pause points, and student video progress
  const [video] = await db
    .select()
    .from(theoryVideos)
    .where(eq(theoryVideos.missionId, mission.id))
    .limit(1);

  const ppRows = video
    ? await db
        .select({
          id: pausePoints.id,
          timestampSeconds: pausePoints.timestampSeconds,
          promptEn: pausePoints.promptEn,
          promptBn: pausePoints.promptBn,
          options: pausePoints.options,
        })
        .from(pausePoints)
        .where(eq(pausePoints.videoId, video.id))
        .orderBy(asc(pausePoints.timestampSeconds))
    : [];

  const [vProg] = video
    ? await db
        .select()
        .from(videoProgress)
        .where(and(eq(videoProgress.studentId, student.id), eq(videoProgress.videoId, video.id)))
        .limit(1)
    : [undefined];

  const answeredRows = video
    ? await db
        .select({ pausePointId: pausePointAnswers.pausePointId })
        .from(pausePointAnswers)
        .where(eq(pausePointAnswers.studentId, student.id))
    : [];
  const validPpIds = new Set(ppRows.map((p) => p.id));
  const answeredIds = answeredRows
    .map((r) => r.pausePointId)
    .filter((id) => validPpIds.has(id));

  const videoCompleted = video ? Boolean(vProg?.completedAt) : true;

  // Load quiz & student's previous attempts
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.missionId, mission.id))
    .limit(1);

  const attemptRows = quiz
    ? await db
        .select({
          passed: quizAttempts.passed,
          scorePercent: quizAttempts.scorePercent,
          submittedAt: quizAttempts.submittedAt,
        })
        .from(quizAttempts)
        .where(and(eq(quizAttempts.quizId, quiz.id), eq(quizAttempts.studentId, student.id)))
        .orderBy(desc(quizAttempts.attemptNumber))
    : [];

  const submittedAttempts = attemptRows.filter((a) => a.submittedAt !== null);
  const quizPassed = submittedAttempts.some((a) => a.passed);
  const bestScore =
    submittedAttempts.length > 0
      ? Math.max(...submittedAttempts.map((a) => a.scorePercent ?? 0))
      : null;

  // v2.2: optional interactive mini-activity (one per mission) + this student's attempt
  const [miniActivity] = await db
    .select()
    .from(miniActivities)
    .where(eq(miniActivities.missionId, mission.id))
    .limit(1);
  const miniActivityView = miniActivity
    ? toMiniActivityPlayView({
        id: miniActivity.id,
        kind: miniActivity.kind,
        titleEn: miniActivity.titleEn,
        titleBn: miniActivity.titleBn,
        payload: miniActivity.payload,
      })
    : null;
  const [miniAttempt] = miniActivity
    ? await db
        .select({
          passed: miniActivityAttempts.passed,
          attemptsCount: miniActivityAttempts.attemptsCount,
        })
        .from(miniActivityAttempts)
        .where(
          and(
            eq(miniActivityAttempts.activityId, miniActivity.id),
            eq(miniActivityAttempts.studentId, student.id),
          ),
        )
        .limit(1)
    : [undefined];
  const miniActivityPassed = Boolean(miniAttempt?.passed);

  // Load latest hands-on submission + attached media
  const [latestSub] = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.missionId, mission.id), eq(submissions.studentId, student.id)))
    .orderBy(desc(submissions.attemptNumber))
    .limit(1);

  const latestMedia = latestSub
    ? await db
        .select({
          id: submissionMedia.id,
          kind: submissionMedia.kind,
          storageDeletedAt: submissionMedia.storageDeletedAt,
        })
        .from(submissionMedia)
        .where(eq(submissionMedia.submissionId, latestSub.id))
    : [];

  const title = pick(locale, { en: mission.titleEn, bn: mission.titleBn });
  const storyIntro = pick(locale, { en: mission.storyIntroEn, bn: mission.storyIntroBn });
  const storyOutro = pick(locale, { en: mission.storyOutroEn, bn: mission.storyOutroBn });
  const physicalTask = pick(locale, { en: mission.physicalTaskEn, bn: mission.physicalTaskBn });
  const keyTakeaway = pick(locale, { en: mission.keyTakeawayEn, bn: mission.keyTakeawayBn });

  const stepStates = [
    { key: "story", href: "#step-story", done: true },
    { key: "video", href: "#step-video", done: videoCompleted },
    { key: "quiz", href: "#step-quiz", done: quizPassed },
    {
      key: "task",
      href: "#step-task",
      done:
        state.status === "completed" ||
        latestSub?.status === "submitted" ||
        latestSub?.status === "approved",
    },
    { key: "review", href: "#step-review", done: state.status === "completed" },
  ] as const;

  const activeStepIdx = stepStates.findIndex((s) => !s.done);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-5 pb-28 lg:pb-12">
      <ScrollQuestRail />

      {/* Top Back Pill + Frosted Liquid-Glass Mission Header & 5-Stage Stepper */}
      <div className="space-y-3">
        <Link
          href={`/student/courses/${course.slug}`}
          className="rbx-btn-white inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black"
        >
          <ArrowLeft aria-hidden className="size-3.5 text-[#008AE6]" />
          {t("backToStoryMap")}
        </Link>

        <header className="rbx-panel rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-black tracking-wider text-[#0077CC] uppercase shadow-xs">
              {pick(locale, { en: course.regionNameEn, bn: course.regionNameBn })} •{" "}
              {t("chapter", { number: formatNumber(mission.position, locale) })}
            </span>
            <span className="rbx-btn-gold inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs font-black">
              <Sparkles aria-hidden className="size-3.5" />+
              {formatNumber(mission.xpReward, locale)} XP
            </span>
          </div>

          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
            {title}
          </h1>

          {/* 5-Stage Connected Roblox Quest Stepper (clickable anchors, zero scrollbar!) */}
          <ol className="no-scrollbar mt-5 flex items-center justify-between gap-1 overflow-x-auto px-1 py-2">
            {stepStates.map((st, idx) => {
              const isCurrent = idx === activeStepIdx;
              return (
                <li key={st.key} className="flex min-w-[68px] flex-1 items-center">
                  <a
                    href={st.href}
                    className="group flex flex-col items-center text-center transition hover:-translate-y-0.5"
                  >
                    <span
                      className={`flex size-10 items-center justify-center rounded-full text-xs font-black transition ${
                        st.done
                          ? "rbx-btn-play"
                          : isCurrent
                            ? "rbx-btn-blue ring-[3px] ring-[#FFD43B] ring-offset-2 ring-offset-white/80"
                            : "border border-white/90 bg-white/70 text-[#64748B] shadow-xs"
                      }`}
                    >
                      {st.done ? (
                        <Check aria-hidden className="size-4 stroke-[3.5]" />
                      ) : (
                        formatNumber(idx + 1, locale)
                      )}
                    </span>
                    <span
                      className={`mt-2 text-[11px] font-black ${
                        st.done
                          ? "text-[#007547]"
                          : isCurrent
                            ? "text-[#0077CC]"
                            : "text-[#47648A]"
                      }`}
                    >
                      {t(`steps.${st.key}`)}
                    </span>
                  </a>
                  {idx < stepStates.length - 1 ? (
                    <div
                      aria-hidden
                      className={`mx-1.5 mb-5 h-1.5 flex-1 rounded-full ${
                        st.done ? "bg-[#10C874]" : "bg-white/75"
                      }`}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </header>
      </div>

      {/* Step 1: Frosted Glass RPG Story Dialogue Box */}
      <ScrollStage>
        <section id="step-story" className="rbx-panel rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-base font-black text-[#0F274A]">
              <span className="rbx-btn-blue flex size-8 items-center justify-center rounded-full">
                <Bot aria-hidden className="size-4" />
              </span>
              {t("step1Heading")}
            </h2>
            <div className="flex items-center gap-2">
              <RobotMascot mood="happy" size="sm" />
              <AvatarRenderer
                avatar={student.avatar}
                size="sm"
                className="border-2 border-[#00A2FF] bg-white"
              />
            </div>
          </div>
          <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/90 bg-white/80 p-4 text-sm font-semibold leading-relaxed text-[#0F274A] shadow-inner">
            {storyIntro}
          </p>
        </section>
      </ScrollStage>

      {/* Step 2: Theory Video & Pause Points */}
      {video ? (
        <ScrollStage>
          <section id="step-video" className="rbx-panel space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2.5 text-base font-black text-[#0F274A]">
                <span className="rbx-btn-purple flex size-8 items-center justify-center rounded-full">
                  <PlayCircle aria-hidden className="size-4" />
                </span>
                {t("step2Heading")}
              </h2>
              {videoCompleted ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-3 py-1 text-xs font-black text-[#007547]">
                  <CheckCircle2 aria-hidden className="size-3.5" />
                  {t("doneBadge")}
                </span>
              ) : null}
            </div>
            <YouTubePausePlayer
              videoId={video.id}
              youtubeVideoId={video.youtubeVideoId}
              durationSeconds={video.durationSeconds}
              initialMaxWatched={vProg?.maxWatchedSeconds ?? 0}
              initialCompleted={videoCompleted}
              pausePoints={ppRows}
              initialAnsweredIds={answeredIds}
            />
          </section>
        </ScrollStage>
      ) : null}

      {/* Step 2b: Interactive Mini-Activity (v2.2, optional) */}
      {miniActivity && miniActivityView ? (
        <ScrollStage>
          <section id="step-activity" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="flex items-center gap-2.5 text-base font-black text-[#0F274A]">
                <span className="rbx-btn-blue flex size-8 items-center justify-center rounded-full">
                  <Puzzle aria-hidden className="size-4" />
                </span>
                {t("activityHeading")}
              </h2>
              {miniActivityPassed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-3 py-1 text-xs font-black text-[#007547]">
                  <CheckCircle2 aria-hidden className="size-3.5" />
                  {t("doneBadge")}
                </span>
              ) : null}
            </div>
            <MiniActivityPlayer
              activityId={miniActivity.id}
              kind={miniActivity.kind}
              title={pick(locale, { en: miniActivity.titleEn, bn: miniActivity.titleBn })}
              view={miniActivityView}
              initialPassed={miniActivityPassed}
              initialAttemptsCount={miniAttempt?.attemptsCount ?? 0}
              locale={locale}
            />
          </section>
        </ScrollStage>
      ) : null}

      {/* Step 3: Mission Quiz */}
      {quiz ? (
        <ScrollStage>
          <section id="step-quiz" className="rbx-panel space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2.5 text-base font-black text-[#0F274A]">
                <span className="rbx-btn-red flex size-8 items-center justify-center rounded-full">
                  <HelpCircle aria-hidden className="size-4" />
                </span>
                {t("step3Heading")}
              </h2>
              {quizPassed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-3 py-1 text-xs font-black text-[#007547]">
                  <CheckCircle2 aria-hidden className="size-3.5" />
                  {t("doneBadge")}
                </span>
              ) : null}
            </div>
            <QuizRunner
              missionId={mission.id}
              videoCompleted={videoCompleted}
              passPercent={quiz.passPercent}
              initialPassed={quizPassed}
              initialAttemptCount={submittedAttempts.length}
              initialBestScore={bestScore}
            />
          </section>
        </ScrollStage>
      ) : null}

      {/* Step 4: Hands-On Class Mission */}
      <ScrollStage>
        <section id="step-task" className="rbx-panel space-y-4 rounded-3xl p-5 sm:p-6">
          <h2 className="flex items-center gap-2.5 text-base font-black text-[#0F274A]">
            <span className="rbx-btn-gold flex size-8 items-center justify-center rounded-full">
              <Wrench aria-hidden className="size-4" />
            </span>
            {t("step4Heading")}
          </h2>
          <p className="whitespace-pre-wrap rounded-2xl border border-white/90 bg-white/80 p-4 text-sm font-semibold leading-relaxed text-[#0F274A] shadow-inner">
            {physicalTask}
          </p>
          {keyTakeaway ? (
            <div className="rounded-2xl border border-[#FFE082] bg-[#FFF8DB]/90 p-4 text-xs font-semibold leading-relaxed text-[#78350F]">
              <span className="font-black text-[#B45309]">{t("keyTakeawayLabel")}: </span>
              {keyTakeaway}
            </div>
          ) : null}

          <SubmissionPanel
            missionId={mission.id}
            quizPassed={quizPassed}
            latestSubmission={
              latestSub
                ? {
                    id: latestSub.id,
                    attemptNumber: latestSub.attemptNumber,
                    textAnswer: latestSub.textAnswer,
                    status: latestSub.status,
                    marks: latestSub.marks,
                    feedback: latestSub.feedback,
                    media: latestMedia.map((m) => ({
                      id: m.id,
                      kind: m.kind,
                      archived: Boolean(m.storageDeletedAt),
                    })),
                  }
                : null
            }
          />
        </section>
      </ScrollStage>

      {/* Step 5: Story Outro & Unlock Celebration (shown once completed) */}
      {state.status === "completed" ? (
        <UnlockCelebration
          heading={t("step5Heading")}
          outroText={storyOutro}
          xpLabel={`+${formatNumber(mission.xpReward, locale)} XP`}
        />
      ) : null}
    </div>
  );
}

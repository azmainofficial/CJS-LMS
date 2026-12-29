"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/config";
import { formatNumber, pick } from "@/lib/i18n";
import {
  getPublishIssues,
  type PausePointInput,
  type PublishIssueCode,
  type QuizQuestionInput,
} from "@/lib/validation/mission";
import { extractYouTubeVideoId, formatDurationSeconds } from "@/lib/youtube";
import {
  deleteDraft,
  publishMission,
  saveMissionStep,
  unpublishMission,
  type MissionStepKey,
} from "@/server/actions/missions";

export interface MissionEditorProps {
  courseId: string;
  courseTitle: string;
  mission: {
    id: string;
    position: number;
    status: "draft" | "published";
    titleEn: string;
    titleBn: string;
    storyIntroEn: string;
    storyIntroBn: string;
    storyOutroEn: string;
    storyOutroBn: string;
    physicalTaskEn: string;
    physicalTaskBn: string;
    keyTakeawayEn: string;
    keyTakeawayBn: string;
    xpReward: number;
    badgeId: string | null;
  };
  video: { youtubeVideoId: string; durationSeconds: number } | null;
  pausePoints: PausePointInput[];
  quiz: {
    passPercent: number;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
  } | null;
  questions: QuizQuestionInput[];
  availableBadges: { id: string; titleEn: string; titleBn: string; category: string }[];
}

const STEPS: MissionStepKey[] = ["story", "task", "video", "quiz", "rewards"];

function emptyPausePoint(): PausePointInput {
  return {
    timestampSeconds: 30,
    promptEn: "",
    promptBn: "",
    options: [
      { en: "", bn: "" },
      { en: "", bn: "" },
    ],
    correctIndex: 0,
    explanationEn: "",
    explanationBn: "",
  };
}

function emptyQuestion(): QuizQuestionInput {
  return {
    promptEn: "",
    promptBn: "",
    options: [
      { en: "", bn: "" },
      { en: "", bn: "" },
    ],
    correctIndex: 0,
    hintEn: "",
    hintBn: "",
  };
}

export function MissionEditor(props: MissionEditorProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("MissionEditor");

  const [activeStep, setActiveStep] = useState<MissionStepKey>("story");
  const [status, setStatus] = useState<"draft" | "published">(props.mission.status);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [serverIssues, setServerIssues] = useState<PublishIssueCode[]>([]);
  const [isPending, startTransition] = useTransition();

  // Step 1: Story
  const [titleEn, setTitleEn] = useState(props.mission.titleEn);
  const [titleBn, setTitleBn] = useState(props.mission.titleBn);
  const [storyIntroEn, setStoryIntroEn] = useState(props.mission.storyIntroEn);
  const [storyIntroBn, setStoryIntroBn] = useState(props.mission.storyIntroBn);
  const [storyOutroEn, setStoryOutroEn] = useState(props.mission.storyOutroEn);
  const [storyOutroBn, setStoryOutroBn] = useState(props.mission.storyOutroBn);

  // Step 2: Physical Class Task
  const [physicalTaskEn, setPhysicalTaskEn] = useState(props.mission.physicalTaskEn);
  const [physicalTaskBn, setPhysicalTaskBn] = useState(props.mission.physicalTaskBn);
  const [keyTakeawayEn, setKeyTakeawayEn] = useState(props.mission.keyTakeawayEn);
  const [keyTakeawayBn, setKeyTakeawayBn] = useState(props.mission.keyTakeawayBn);

  // Step 3: Video & Pause Points
  const [youtubeUrl, setYoutubeUrl] = useState(props.video?.youtubeVideoId ?? "");
  const [durationSeconds, setDurationSeconds] = useState<number>(
    props.video?.durationSeconds ?? 180,
  );
  const [pausePointList, setPausePointList] = useState<PausePointInput[]>(props.pausePoints);

  // Step 4: Quiz
  const [passPercent, setPassPercent] = useState<number>(props.quiz?.passPercent ?? 70);
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(
    props.quiz?.shuffleQuestions ?? true,
  );
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(
    props.quiz?.shuffleOptions ?? true,
  );
  const [questionList, setQuestionList] = useState<QuizQuestionInput[]>(props.questions);

  // Step 5: Rewards
  const [xpReward, setXpReward] = useState<number>(props.mission.xpReward);
  const [badgeId, setBadgeId] = useState<string>(props.mission.badgeId ?? "");

  const detectedVideoId = extractYouTubeVideoId(youtubeUrl);

  const liveIssues = getPublishIssues({
    titleEn,
    titleBn,
    storyIntroEn,
    storyIntroBn,
    physicalTaskEn,
    physicalTaskBn,
    video: detectedVideoId ? { youtubeVideoId: detectedVideoId, durationSeconds } : null,
    pausePoints: pausePointList.map((p) => ({ timestampSeconds: p.timestampSeconds })),
    quizQuestionCount: questionList.length,
  });

  function buildStepPayload(step: MissionStepKey): unknown {
    switch (step) {
      case "story":
        return { titleEn, titleBn, storyIntroEn, storyIntroBn, storyOutroEn, storyOutroBn };
      case "task":
        return { physicalTaskEn, physicalTaskBn, keyTakeawayEn, keyTakeawayBn };
      case "video":
        return { youtubeUrl, durationSeconds, pausePoints: pausePointList };
      case "quiz":
        return { passPercent, shuffleQuestions, shuffleOptions, questions: questionList };
      case "rewards":
        return { xpReward, badgeId };
    }
  }

  function handleSaveStep(step: MissionStepKey, nextStep?: MissionStepKey) {
    setFeedback(null);
    setServerIssues([]);
    startTransition(async () => {
      const res = await saveMissionStep(props.mission.id, step, buildStepPayload(step));
      if (!res.ok) {
        setFeedback({ kind: "error", text: t(`errors.${res.error}`) });
        return;
      }
      if (step === "video" && res.data.itemIds) {
        const ids = res.data.itemIds;
        setPausePointList((prev) =>
          [...prev]
            .sort((a, b) => a.timestampSeconds - b.timestampSeconds)
            .map((item, idx) => (ids[idx] ? { ...item, id: ids[idx] } : item)),
        );
      } else if (step === "quiz" && res.data.itemIds) {
        const ids = res.data.itemIds;
        setQuestionList((prev) =>
          prev.map((item, idx) => (ids[idx] ? { ...item, id: ids[idx] } : item)),
        );
      }
      setFeedback({ kind: "success", text: t("savedNotice") });
      if (nextStep) setActiveStep(nextStep);
      router.refresh();
    });
  }

  function handlePublish() {
    setFeedback(null);
    setServerIssues([]);
    startTransition(async () => {
      const res = await publishMission(props.mission.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: t(`errors.${res.error}`) });
        if (res.publishIssues) setServerIssues(res.publishIssues);
        return;
      }
      setStatus("published");
      setFeedback({ kind: "success", text: t("publishedNotice") });
      router.refresh();
    });
  }

  function handleUnpublish() {
    setFeedback(null);
    startTransition(async () => {
      const res = await unpublishMission(props.mission.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: t(`errors.${res.error}`) });
        return;
      }
      setStatus("draft");
      setFeedback({ kind: "success", text: t("unpublishedNotice") });
      router.refresh();
    });
  }

  function handleDeleteDraft() {
    if (!window.confirm(t("deleteConfirm"))) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteDraft(props.mission.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: t(`errors.${res.error}`) });
        return;
      }
      router.push(`/teacher/courses/${props.courseId}/missions`);
      router.refresh();
    });
  }

  const displayedIssues = serverIssues.length > 0 ? serverIssues : liveIssues;

  return (
    <div className="space-y-6">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-5 shadow-xs">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">
            {props.courseTitle} • {t("chapterLabel", { number: formatNumber(props.mission.position, locale) })}
          </p>
          <h1 className="mt-1 truncate text-xl font-extrabold tracking-tight sm:text-2xl">
            {pick(locale, { en: titleEn || props.mission.titleEn, bn: titleBn || props.mission.titleBn })}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              status === "published"
                ? "inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                : "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400"
            }
          >
            {status === "published" ? <CheckCircle2 aria-hidden className="size-3.5" /> : null}
            {t(`status.${status}`)}
          </span>
          <Link
            href={`/teacher/courses/${props.courseId}/missions/${props.mission.id}/preview`}
            className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-xl" })}
          >
            <Eye aria-hidden className="size-3.5" />
            {t("preview")}
          </Link>
        </div>
      </div>

      {/* Stepper tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("stepsAria")}>
        {STEPS.map((step, index) => {
          const isCurrent = activeStep === step;
          return (
            <button
              key={step}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => {
                setFeedback(null);
                setActiveStep(step);
              }}
              className={
                isCurrent
                  ? "inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs"
                  : "inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
              }
            >
              <span>{formatNumber(index + 1, locale)}.</span>
              <span>{t(`steps.${step}`)}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback banner */}
      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              : "flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
          }
        >
          {feedback.kind === "error" ? (
            <AlertCircle aria-hidden className="size-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Step 1: Story */}
      {activeStep === "story" ? (
        <section className="space-y-5 rounded-3xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-bold">{t("story.heading")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.titleEn")}</span>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                maxLength={160}
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.titleBn")}</span>
              <input
                type="text"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                maxLength={160}
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.introEn")}</span>
              <textarea
                rows={4}
                value={storyIntroEn}
                onChange={(e) => setStoryIntroEn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.introBn")}</span>
              <textarea
                rows={4}
                value={storyIntroBn}
                onChange={(e) => setStoryIntroBn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.outroEn")}</span>
              <textarea
                rows={3}
                value={storyOutroEn}
                onChange={(e) => setStoryOutroEn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("story.outroBn")}</span>
              <textarea
                rows={3}
                value={storyOutroBn}
                onChange={(e) => setStoryOutroBn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("story")}
              variant="outline"
              className="rounded-full"
            >
              <Save aria-hidden className="size-4" />
              {t("saveDraft")}
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("story", "task")}
              className="rounded-full"
            >
              {t("saveAndNext")}
            </Button>
          </div>
        </section>
      ) : null}

      {/* Step 2: Physical Class Task */}
      {activeStep === "task" ? (
        <section className="space-y-5 rounded-3xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-bold">{t("task.heading")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("task.physicalEn")}</span>
              <textarea
                rows={5}
                value={physicalTaskEn}
                onChange={(e) => setPhysicalTaskEn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("task.physicalBn")}</span>
              <textarea
                rows={5}
                value={physicalTaskBn}
                onChange={(e) => setPhysicalTaskBn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("task.takeawayEn")}</span>
              <textarea
                rows={2}
                value={keyTakeawayEn}
                onChange={(e) => setKeyTakeawayEn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("task.takeawayBn")}</span>
              <textarea
                rows={2}
                value={keyTakeawayBn}
                onChange={(e) => setKeyTakeawayBn(e.target.value)}
                className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("task")}
              variant="outline"
              className="rounded-full"
            >
              <Save aria-hidden className="size-4" />
              {t("saveDraft")}
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("task", "video")}
              className="rounded-full"
            >
              {t("saveAndNext")}
            </Button>
          </div>
        </section>
      ) : null}

      {/* Step 3: Video & Pause Points */}
      {activeStep === "video" ? (
        <section className="space-y-5 rounded-3xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-bold">{t("video.heading")}</h2>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("video.urlLabel")}</span>
              <input
                type="text"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtu.be/..."
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              />
              {youtubeUrl.trim() ? (
                <p className="text-xs text-muted-foreground">
                  {detectedVideoId
                    ? t("video.detectedId", { id: detectedVideoId })
                    : t("errors.invalidYoutubeUrl")}
                </p>
              ) : null}
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("video.durationLabel")}</span>
              <input
                type="number"
                min={1}
                max={7200}
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value) || 0)}
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              />
              <p className="text-xs text-muted-foreground">
                {formatDurationSeconds(durationSeconds)}
              </p>
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t("video.pauseHeading")}</h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() => setPausePointList((prev) => [...prev, emptyPausePoint()])}
              >
                <Plus aria-hidden className="size-3.5" />
                {t("video.addPause")}
              </Button>
            </div>

            {pausePointList.map((pp, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border bg-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <span>{t("video.timestampLabel")}</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, durationSeconds - 1)}
                      value={pp.timestampSeconds}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setPausePointList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, timestampSeconds: val } : item,
                          ),
                        );
                      }}
                      className="h-8 w-24 rounded-lg border bg-background px-2 text-xs"
                    />
                    <span className="text-muted-foreground">
                      ({formatDurationSeconds(pp.timestampSeconds)})
                    </span>
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() =>
                      setPausePointList((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                    {t("remove")}
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={pp.promptEn}
                    placeholder={t("promptEnPlaceholder")}
                    onChange={(e) =>
                      setPausePointList((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, promptEn: e.target.value } : item,
                        ),
                      )
                    }
                    className="h-9 rounded-lg border bg-background px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={pp.promptBn}
                    placeholder={t("promptBnPlaceholder")}
                    onChange={(e) =>
                      setPausePointList((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, promptBn: e.target.value } : item,
                        ),
                      )
                    }
                    className="h-9 rounded-lg border bg-background px-3 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  {pp.options.map((opt, optIdx) => (
                    <div key={optIdx} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                      <input
                        type="radio"
                        name={`pp-correct-${idx}`}
                        checked={pp.correctIndex === optIdx}
                        onChange={() =>
                          setPausePointList((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, correctIndex: optIdx } : item,
                            ),
                          )
                        }
                        aria-label={t("markCorrect")}
                      />
                      <input
                        type="text"
                        value={opt.en}
                        placeholder={t("optionEnPlaceholder", { n: optIdx + 1 })}
                        onChange={(e) =>
                          setPausePointList((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    options: item.options.map((o, oi) =>
                                      oi === optIdx ? { ...o, en: e.target.value } : o,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                      />
                      <input
                        type="text"
                        value={opt.bn}
                        placeholder={t("optionBnPlaceholder", { n: optIdx + 1 })}
                        onChange={(e) =>
                          setPausePointList((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    options: item.options.map((o, oi) =>
                                      oi === optIdx ? { ...o, bn: e.target.value } : o,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                      />
                      {pp.options.length > 2 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPausePointList((prev) =>
                              prev.map((item, i) => {
                                if (i !== idx) return item;
                                const nextOpts = item.options.filter((_, oi) => oi !== optIdx);
                                return {
                                  ...item,
                                  options: nextOpts,
                                  correctIndex: Math.min(item.correctIndex, nextOpts.length - 1),
                                };
                              }),
                            )
                          }
                          className="text-xs text-destructive hover:underline"
                        >
                          ×
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {pp.options.length < 4 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() =>
                        setPausePointList((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, options: [...item.options, { en: "", bn: "" }] }
                              : item,
                          ),
                        )
                      }
                    >
                      + {t("addOption")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("video")}
              variant="outline"
              className="rounded-full"
            >
              <Save aria-hidden className="size-4" />
              {t("saveDraft")}
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("video", "quiz")}
              className="rounded-full"
            >
              {t("saveAndNext")}
            </Button>
          </div>
        </section>
      ) : null}

      {/* Step 4: Quiz */}
      {activeStep === "quiz" ? (
        <section className="space-y-5 rounded-3xl border bg-card p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t("quiz.heading")}</h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-xl"
              onClick={() => setQuestionList((prev) => [...prev, emptyQuestion()])}
            >
              <Plus aria-hidden className="size-3.5" />
              {t("quiz.addQuestion")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-muted/40 p-4 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold">
              <span>{t("quiz.passPercentLabel")}</span>
              <input
                type="number"
                min={1}
                max={100}
                value={passPercent}
                onChange={(e) => setPassPercent(Number(e.target.value) || 70)}
                className="h-8 w-20 rounded-lg border bg-background px-2 text-xs"
              />
              <span>%</span>
            </label>
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
              />
              <span>{t("quiz.shuffleQuestions")}</span>
            </label>
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
              />
              <span>{t("quiz.shuffleOptions")}</span>
            </label>
          </div>

          {questionList.map((q, idx) => (
            <div key={idx} className="space-y-3 rounded-2xl border bg-muted/30 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold">
                  {t("quiz.questionNumber", { n: formatNumber(idx + 1, locale) })}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setQuestionList((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                  {t("remove")}
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={q.promptEn}
                  placeholder={t("promptEnPlaceholder")}
                  onChange={(e) =>
                    setQuestionList((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, promptEn: e.target.value } : item,
                      ),
                    )
                  }
                  className="h-9 rounded-lg border bg-background px-3 text-xs"
                />
                <input
                  type="text"
                  value={q.promptBn}
                  placeholder={t("promptBnPlaceholder")}
                  onChange={(e) =>
                    setQuestionList((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, promptBn: e.target.value } : item,
                      ),
                    )
                  }
                  className="h-9 rounded-lg border bg-background px-3 text-xs"
                />
              </div>

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => (
                  <div key={optIdx} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                    <input
                      type="radio"
                      name={`q-correct-${idx}`}
                      checked={q.correctIndex === optIdx}
                      onChange={() =>
                        setQuestionList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, correctIndex: optIdx } : item,
                          ),
                        )
                      }
                      aria-label={t("markCorrect")}
                    />
                    <input
                      type="text"
                      value={opt.en}
                      placeholder={t("optionEnPlaceholder", { n: optIdx + 1 })}
                      onChange={(e) =>
                        setQuestionList((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  options: item.options.map((o, oi) =>
                                    oi === optIdx ? { ...o, en: e.target.value } : o,
                                  ),
                                }
                              : item,
                          ),
                        )
                      }
                      className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                    />
                    <input
                      type="text"
                      value={opt.bn}
                      placeholder={t("optionBnPlaceholder", { n: optIdx + 1 })}
                      onChange={(e) =>
                        setQuestionList((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  options: item.options.map((o, oi) =>
                                    oi === optIdx ? { ...o, bn: e.target.value } : o,
                                  ),
                                }
                              : item,
                          ),
                        )
                      }
                      className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                    />
                    {q.options.length > 2 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestionList((prev) =>
                            prev.map((item, i) => {
                              if (i !== idx) return item;
                              const nextOpts = item.options.filter((_, oi) => oi !== optIdx);
                              return {
                                ...item,
                                options: nextOpts,
                                correctIndex: Math.min(item.correctIndex, nextOpts.length - 1),
                              };
                            }),
                          )
                        }
                        className="text-xs text-destructive hover:underline"
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                ))}
                {q.options.length < 4 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() =>
                      setQuestionList((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, options: [...item.options, { en: "", bn: "" }] }
                            : item,
                        ),
                      )
                    }
                  >
                    + {t("addOption")}
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={q.hintEn}
                  placeholder={t("quiz.hintEnPlaceholder")}
                  onChange={(e) =>
                    setQuestionList((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, hintEn: e.target.value } : item,
                      ),
                    )
                  }
                  className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={q.hintBn}
                  placeholder={t("quiz.hintBnPlaceholder")}
                  onChange={(e) =>
                    setQuestionList((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, hintBn: e.target.value } : item,
                      ),
                    )
                  }
                  className="h-8 rounded-lg border bg-background px-2.5 text-xs"
                />
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("quiz")}
              variant="outline"
              className="rounded-full"
            >
              <Save aria-hidden className="size-4" />
              {t("saveDraft")}
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSaveStep("quiz", "rewards")}
              className="rounded-full"
            >
              {t("saveAndNext")}
            </Button>
          </div>
        </section>
      ) : null}

      {/* Step 5: Rewards & Publish */}
      {activeStep === "rewards" ? (
        <section className="space-y-6 rounded-3xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-bold">{t("rewards.heading")}</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("rewards.xpLabel")}</span>
              <input
                type="number"
                min={0}
                max={5000}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value) || 0)}
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">{t("rewards.badgeLabel")}</span>
              <select
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
              >
                <option value="">{t("rewards.noBadge")}</option>
                {props.availableBadges.map((b) => (
                  <option key={b.id} value={b.id}>
                    {pick(locale, { en: b.titleEn, bn: b.titleBn })}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Button
            type="button"
            disabled={isPending}
            onClick={() => handleSaveStep("rewards")}
            variant="outline"
            className="rounded-full"
          >
            <Save aria-hidden className="size-4" />
            {t("saveDraft")}
          </Button>

          {/* Publish checklist */}
          <div className="rounded-2xl border bg-muted/30 p-4">
            <h3 className="text-sm font-bold">{t("publishChecklistHeading")}</h3>
            {displayedIssues.length === 0 ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 aria-hidden className="size-4" />
                {t("readyToPublish")}
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs text-destructive">
                {displayedIssues.map((code) => (
                  <li key={code} className="flex items-center gap-1.5">
                    <AlertCircle aria-hidden className="size-3.5 shrink-0" />
                    <span>{t(`publishIssues.${code}`)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {status === "draft" ? (
                <>
                  <Button
                    type="button"
                    disabled={isPending || liveIssues.length > 0}
                    onClick={handlePublish}
                    className="rounded-full"
                  >
                    <UploadCloud aria-hidden className="size-4" />
                    {t("publishButton")}
                  </Button>
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={handleDeleteDraft}
                    variant="destructive"
                    className="rounded-full"
                  >
                    <Trash2 aria-hidden className="size-4" />
                    {t("deleteDraftButton")}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={handleUnpublish}
                  variant="outline"
                  className="rounded-full"
                >
                  {t("unpublishButton")}
                </Button>
              )}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

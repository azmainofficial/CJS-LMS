"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2, Lightbulb, Lock, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber, pick } from "@/lib/i18n";
import type { SanitizedQuizQuestion } from "@/lib/quiz";
import { startQuizAttempt, submitQuizAttempt } from "@/server/actions/quizzes";

interface QuizRunnerProps {
  missionId: string;
  videoCompleted: boolean;
  passPercent: number;
  initialPassed: boolean;
  initialAttemptCount: number;
  initialBestScore: number | null;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function QuizRunner({
  missionId,
  videoCompleted,
  passPercent,
  initialPassed,
  initialAttemptCount,
  initialBestScore,
}: QuizRunnerProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentQuiz");
  const { play } = useGameSound();

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [questions, setQuestions] = useState<SanitizedQuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<{
    scorePercent: number;
    passed: boolean;
    correctCount: number;
    totalCount: number;
    perQuestion: Record<string, boolean>;
  } | null>(null);
  const [passedEver, setPassedEver] = useState<boolean>(initialPassed);
  const [attemptCount, setAttemptCount] = useState<number>(initialAttemptCount);
  const [bestScore, setBestScore] = useState<number | null>(initialBestScore);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!videoCompleted) {
    return (
      <div className="rbx-track flex items-center gap-3 rounded-2xl p-5 text-sm font-bold text-[#3B5980]">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#F59E0B] shadow-xs">
          <Lock aria-hidden className="size-5" />
        </span>
        <span>{t("lockedUntilVideo")}</span>
      </div>
    );
  }

  function handleStart() {
    play("click");
    setError(null);
    setResult(null);
    setAnswers({});
    setOpenHints({});
    startTransition(async () => {
      const res = await startQuizAttempt(missionId);
      if (!res.ok) {
        setError(t(`errors.${res.error}`));
        return;
      }
      setAttemptId(res.attemptId);
      setQuestions(res.questions);
    });
  }

  function handleSubmit() {
    if (!attemptId) return;
    setError(null);
    startTransition(async () => {
      const payload = questions.map((q) => ({
        questionId: q.questionId,
        selectedIndex: answers[q.questionId] ?? -1,
      }));
      if (payload.some((p) => p.selectedIndex < 0)) {
        setError(t("answerAllQuestions"));
        return;
      }

      const res = await submitQuizAttempt({ attemptId, answers: payload });
      if (!res.ok) {
        setError(t(`errors.${res.error}`));
        return;
      }

      const perQuestionMap: Record<string, boolean> = {};
      for (const item of res.perQuestion) {
        perQuestionMap[item.questionId] = item.correct;
      }

      setResult({
        scorePercent: res.scorePercent,
        passed: res.passed,
        correctCount: res.correctCount,
        totalCount: res.totalCount,
        perQuestion: perQuestionMap,
      });
      setAttemptCount((c) => c + 1);
      setBestScore((prev) => (prev === null ? res.scorePercent : Math.max(prev, res.scorePercent)));
      if (res.passed) {
        play("fanfare");
        setConfettiTrigger((n) => n + 1);
        setPassedEver(true);
        router.refresh();
      } else {
        play("wrong");
      }
    });
  }

  const answeredCount = questions.filter((q) => answers[q.questionId] !== undefined).length;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const allAnswered =
    questions.length > 0 && answeredCount === questions.length;

  return (
    <div className="space-y-4">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Frosted Arcade Quiz Status Strip */}
      <div className="rbx-track flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
        <span className="font-extrabold text-[#274F80]">
          {t("passMarkLabel", { percent: formatNumber(passPercent, locale) })}
          {attemptCount > 0 && bestScore !== null
            ? ` • ${t("bestScore", {
                score: formatNumber(bestScore, locale),
                attempts: formatNumber(attemptCount, locale),
              })}`
            : ""}
        </span>
        {passedEver ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-3 py-1 font-black text-[#007547]">
            <CheckCircle2 aria-hidden className="size-3.5" />
            {t("passedBadge")}
          </span>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-black text-[#C21242]"
        >
          {error}
        </p>
      ) : null}

      {!attemptId ? (
        <div className="flex flex-col items-center rounded-3xl border border-white/85 bg-white/65 p-6 text-center shadow-inner">
          <RobotMascot mood={passedEver ? "cheering" : "happy"} size="md" />
          <p className="mt-3 text-base font-black text-[#0F274A]">
            {passedEver ? t("alreadyPassedPrompt") : t("readyPrompt")}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#47648A]">{t("unlimitedRetriesNote")}</p>
          <button
            type="button"
            disabled={isPending}
            onClick={handleStart}
            className="rbx-btn-blue mt-5 inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-black uppercase"
          >
            <Sparkles aria-hidden className="size-4" />
            {passedEver ? t("practiceAgainButton") : t("startButton")}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Live shiny answered-progress bar */}
          <div className="h-3 w-full overflow-hidden rounded-full bg-white/80 p-0.5 shadow-inner">
            <div
              className="rbx-xp-fill h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(5, progressPct)}%` }}
            />
          </div>

          {result ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={
                result.passed
                  ? "rounded-3xl border-2 border-[#86F7C7] bg-[#E6FAF2]/95 p-5 shadow-sm"
                  : "rounded-3xl border-2 border-[#FFE082] bg-[#FFF8DB]/95 p-5 shadow-sm"
              }
            >
              <p className="text-sm font-black text-[#0F274A]">
                {result.passed
                  ? t("resultPassed", {
                      score: formatNumber(result.scorePercent, locale),
                      correct: formatNumber(result.correctCount, locale),
                      total: formatNumber(result.totalCount, locale),
                    })
                  : t("resultFailed", {
                      score: formatNumber(result.scorePercent, locale),
                      pass: formatNumber(passPercent, locale),
                    })}
              </p>
              <button
                type="button"
                disabled={isPending}
                onClick={handleStart}
                className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-black uppercase ${
                  result.passed ? "rbx-btn-play" : "rbx-btn-gold"
                }`}
              >
                <RotateCcw aria-hidden className="size-3.5" />
                {t("tryAgainButton")}
              </button>
            </motion.div>
          ) : null}

          <ol className="space-y-4">
            {questions.map((q, idx) => {
              const qResult = result?.perQuestion[q.questionId];
              const hintText = pick(locale, { en: q.hintEn, bn: q.hintBn });

              return (
                <li
                  key={q.questionId}
                  className="rounded-3xl border border-white/90 bg-white/80 p-4 shadow-xs sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-black leading-snug text-[#0F274A]">
                      {formatNumber(idx + 1, locale)}.{" "}
                      {pick(locale, { en: q.promptEn, bn: q.promptBn })}
                    </p>
                    {qResult !== undefined ? (
                      qResult ? (
                        <CheckCircle2 aria-hidden className="size-5 shrink-0 text-[#00B06F]" />
                      ) : (
                        <XCircle aria-hidden className="size-5 shrink-0 text-[#FF2E63]" />
                      )
                    ) : null}
                  </div>

                  {/* Glossy Roblox Option Tiles */}
                  <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isChosen = answers[q.questionId] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={Boolean(result)}
                          onClick={() => {
                            play("pop");
                            setAnswers((prev) => ({ ...prev, [q.questionId]: optIdx }));
                          }}
                          className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left text-xs font-extrabold transition active:translate-y-0.5 ${
                            isChosen
                              ? "border-[#00A2FF] bg-[#E8F6FF] text-[#0062B0] shadow-[0_6px_16px_-6px_rgba(0,162,255,0.4)]"
                              : "border-white/90 bg-white/90 text-[#0F274A] shadow-xs hover:border-[#7DD3FC]"
                          }`}
                        >
                          <span
                            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                              isChosen
                                ? "bg-[#00A2FF] text-white"
                                : "bg-[#E6F2FE] text-[#0077CC]"
                            }`}
                          >
                            {OPTION_LETTERS[optIdx] ?? optIdx + 1}
                          </span>
                          <span>{pick(locale, opt)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {hintText ? (
                    <div className="mt-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          play("chirp");
                          setOpenHints((prev) => ({
                            ...prev,
                            [q.questionId]: !prev[q.questionId],
                          }));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE082] bg-[#FFF8DB] px-3 py-1 text-xs font-black text-[#B45309] transition hover:bg-[#FFF0B3]"
                      >
                        <Lightbulb aria-hidden className="size-3.5 text-[#F59E0B]" />
                        {t("mascotHintButton")}
                      </button>
                      {openHints[q.questionId] ? (
                        <p className="mt-2 rounded-2xl border border-[#FFE082] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-bold text-[#78350F]">
                          🤖 {hintText}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {!result ? (
            <button
              type="button"
              disabled={!allAnswered || isPending}
              onClick={handleSubmit}
              className="rbx-btn-play inline-flex w-full items-center justify-center rounded-full py-3.5 text-sm font-black uppercase disabled:opacity-50 sm:w-auto sm:px-9"
            >
              {isPending ? t("grading") : t("submitButton")}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

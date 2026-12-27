"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  ListOrdered,
  Puzzle,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber, pick } from "@/lib/i18n";
import type {
  BilingualText,
  LabelPictureAnswer,
  MatchingAnswer,
  MiniActivityKind,
  MiniActivityPlayView,
  SequencingAnswer,
} from "@/lib/mini-activities";
import { submitMiniActivityAttempt } from "@/server/actions/mini-activities";

export interface MiniActivityPlayerProps {
  activityId: string;
  kind: MiniActivityKind;
  /** Activity title: a localized string or a bilingual `{ en, bn }` pair. */
  title: string | BilingualText;
  /** Shuffled, answer-free view built with `toMiniActivityPlayView`. */
  view: MiniActivityPlayView;
  initialPassed?: boolean;
  initialAttemptsCount?: number;
  /** Optional locale override; falls back to next-intl's active locale. */
  locale?: AppLocale;
}

function KindIcon({ kind }: { kind: MiniActivityKind }) {
  if (kind === "matching") return <Puzzle aria-hidden className="size-4" />;
  if (kind === "sequencing") return <ListOrdered aria-hidden className="size-4" />;
  return <ImageIcon aria-hidden className="size-4" />;
}

/**
 * Frosted-glass Roblox-style player for all three v2.2 mini-activity kinds.
 * Choices are made locally; grading happens ONLY in `submitMiniActivityAttempt`
 * (server-side). No answer key is ever sent to the browser.
 */
export function MiniActivityPlayer({
  activityId,
  kind,
  title,
  view,
  initialPassed = false,
  initialAttemptsCount = 0,
  locale: localeProp,
}: MiniActivityPlayerProps) {
  const detectedLocale = useLocale() as AppLocale;
  const locale: AppLocale = localeProp ?? detectedLocale;
  const t = useTranslations("MiniActivities");
  const { play } = useGameSound();

  const [passedEver, setPassedEver] = useState<boolean>(initialPassed);
  const [attemptsCount, setAttemptsCount] = useState<number>(initialAttemptsCount);
  const [result, setResult] = useState<{
    passed: boolean;
    correctCount: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [isPending, startTransition] = useTransition();

  // Matching: leftId -> rightId (because pair id identifies both sides).
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);

  // Sequencing: ordered step ids (initial shuffled order comes from the view).
  const [order, setOrder] = useState<string[]>(() =>
    view.kind === "sequencing" ? view.steps.map((step) => step.id) : [],
  );

  // Label-the-picture: targetId -> labelId.
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  function tr(text: BilingualText): string {
    return pick(locale, text);
  }

  const titleText = typeof title === "string" ? title : tr(title);

  function num(value: number): string {
    return formatNumber(value, locale);
  }

  const locked = isPending || result !== null;

  const totalItems =
    view.kind === "matching"
      ? view.lefts.length
      : view.kind === "sequencing"
        ? view.steps.length
        : view.targets.length;

  const doneItems =
    view.kind === "matching"
      ? view.lefts.filter((left) => matches[left.id] !== undefined).length
      : view.kind === "sequencing"
        ? order.length
        : view.targets.filter((target) => placements[target.id] !== undefined).length;

  const isComplete = totalItems > 0 && doneItems >= totalItems;
  const progressPct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  const selectedLabel =
    view.kind === "label_picture" && selectedLabelId
      ? view.labels.find((label) => label.id === selectedLabelId)
      : undefined;

  const instruction =
    view.kind === "matching"
      ? selectedLeftId
        ? t("player.matching.selectedHint")
        : t("player.matching.instructions")
      : view.kind === "sequencing"
        ? t("player.sequencing.instructions")
        : selectedLabel
          ? t("player.labelPicture.selectedLabel", { label: tr(selectedLabel.text) })
          : t("player.labelPicture.instructions");

  function handleLeftClick(leftId: string) {
    if (locked) return;
    play("pop");
    setSelectedLeftId((prev) => (prev === leftId ? null : leftId));
  }

  function handleRightClick(rightId: string) {
    if (locked) return;
    play("pop");
    if (selectedLeftId) {
      const leftId = selectedLeftId;
      setMatches((prev) => {
        const next = { ...prev };
        if (next[leftId] === rightId) {
          // Tapping the same pair again unpairs it.
          delete next[leftId];
          return next;
        }
        // One right card can only be paired with one left card.
        for (const key of Object.keys(next)) {
          if (next[key] === rightId) delete next[key];
        }
        next[leftId] = rightId;
        return next;
      });
      setSelectedLeftId(null);
      return;
    }
    // No left selected: pick up the left card currently using this right card.
    const owner = Object.keys(matches).find((leftId) => matches[leftId] === rightId);
    if (owner) setSelectedLeftId(owner);
  }

  function moveStep(index: number, direction: -1 | 1) {
    if (locked) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= order.length) return;
    play("pop");
    setOrder((prev) => {
      const next = [...prev];
      const item = next[index];
      if (item === undefined) return prev;
      next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  }

  function handleLabelChipClick(labelId: string) {
    if (locked) return;
    play("pop");
    setSelectedLabelId((prev) => (prev === labelId ? null : labelId));
  }

  function handleHotspotClick(targetId: string) {
    if (locked) return;
    play("pop");
    if (selectedLabelId) {
      const labelId = selectedLabelId;
      setPlacements((prev) => {
        const next = { ...prev };
        if (next[targetId] === labelId) {
          // Tapping the same spot again removes the label.
          delete next[targetId];
          return next;
        }
        // One label can only sit on one hotspot.
        for (const key of Object.keys(next)) {
          if (next[key] === labelId) delete next[key];
        }
        next[targetId] = labelId;
        return next;
      });
      setSelectedLabelId(null);
      return;
    }
    // No label selected: pick up the label already placed on this hotspot.
    const existing = placements[targetId];
    if (existing) setSelectedLabelId(existing);
  }

  function handleSubmit() {
    if (isPending || result) return;
    if (!isComplete) {
      setError(t("player.status.incomplete"));
      return;
    }
    setError(null);

    let answer: MatchingAnswer | SequencingAnswer | LabelPictureAnswer;
    if (view.kind === "matching") {
      const matchList: { leftId: string; rightId: string }[] = [];
      for (const left of view.lefts) {
        const rightId = matches[left.id];
        if (rightId) matchList.push({ leftId: left.id, rightId });
      }
      answer = { matches: matchList };
    } else if (view.kind === "sequencing") {
      answer = { order };
    } else {
      const assignments: Record<string, string> = {};
      for (const target of view.targets) {
        const labelId = placements[target.id];
        if (labelId) assignments[target.id] = labelId;
      }
      answer = { assignments };
    }

    startTransition(async () => {
      const res = await submitMiniActivityAttempt({ activityId, answer });
      if (!res.ok) {
        setError(t(`player.errors.${res.error}`));
        play("wrong");
        return;
      }
      setResult({
        passed: res.passed,
        correctCount: res.correctCount,
        total: res.total,
      });
      setAttemptsCount(res.attemptsCount);
      if (res.passed) {
        setPassedEver(true);
        setConfettiTrigger((n) => n + 1);
        play("fanfare");
      } else {
        play("wrong");
      }
    });
  }

  function handleReset(mode: "pass" | "miss") {
    setError(null);
    setResult(null);
    setSelectedLeftId(null);
    setSelectedLabelId(null);
    if (mode === "pass") {
      // "Play again" starts fresh.
      setMatches({});
      setPlacements({});
      setImageFailed(false);
      setOrder(view.kind === "sequencing" ? view.steps.map((step) => step.id) : []);
    }
    // On a miss, keep the student's choices so they can adjust them.
    play("click");
  }

  return (
    <div className="rbx-panel rounded-3xl p-4 sm:p-5">
      <ConfettiBurst trigger={confettiTrigger} />

      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="rbx-btn-blue flex size-9 shrink-0 items-center justify-center rounded-2xl">
            <KindIcon kind={kind} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-black tracking-wide text-[#0077CC] uppercase">
              {t(`player.kinds.${kind}`)}
            </p>
            <h3 className="text-base font-black text-[#0F274A] sm:text-lg">{titleText}</h3>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {attemptsCount > 0 ? (
            <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-black text-[#274F80] shadow-xs">
              {t("player.attempts", { count: num(attemptsCount) })}
            </span>
          ) : null}
          {passedEver ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-3 py-1 text-[11px] font-black text-[#007547]">
              <CheckCircle2 aria-hidden className="size-3.5" />
              {t("player.completedBadge")}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/80 p-0.5 shadow-inner">
          <div
            className="rbx-xp-fill h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="text-[11px] font-black text-[#274F80]">
          {t("player.progress", { done: num(doneItems), total: num(totalItems) })}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-4 py-2.5 text-xs font-black text-[#C21242]"
        >
          {error}
        </p>
      ) : null}

      <p className="mt-4 rounded-2xl border border-white/90 bg-white/75 px-4 py-2.5 text-xs font-bold text-[#274F80] shadow-inner">
        {instruction}
      </p>

      {/* ---------------- Matching ---------------- */}
      {view.kind === "matching" ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="space-y-2">
            {view.lefts.map((left, index) => {
              const isMatched = matches[left.id] !== undefined;
              const isSelected = selectedLeftId === left.id;
              const pairedText = isMatched ? ` — ${t("player.matching.paired")}` : "";
              return (
                <button
                  key={left.id}
                  type="button"
                  disabled={locked}
                  aria-pressed={isSelected}
                  aria-label={`${t("player.matching.leftAria", {
                    number: num(index + 1),
                    text: tr(left.text),
                  })}${pairedText}`}
                  onClick={() => handleLeftClick(left.id)}
                  className={`flex min-h-14 w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left text-xs font-extrabold transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-default sm:text-sm ${
                    isSelected
                      ? "border-[#00A2FF] bg-[#E8F6FF] text-[#0062B0] shadow-[0_6px_16px_-6px_rgba(0,162,255,0.45)]"
                      : isMatched
                        ? "border-[#86F7C7] bg-[#E6FAF2] text-[#075E43]"
                        : "border-white/90 bg-white/90 text-[#0F274A] shadow-xs hover:border-[#7DD3FC]"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      isMatched
                        ? "bg-[#00B06F] text-white"
                        : isSelected
                          ? "bg-[#00A2FF] text-white"
                          : "bg-[#E6F2FE] text-[#0077CC]"
                    }`}
                  >
                    {num(index + 1)}
                  </span>
                  <span className="min-w-0 flex-1">{tr(left.text)}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {view.rights.map((right, index) => {
              const matchedLeftId = Object.keys(matches).find(
                (leftId) => matches[leftId] === right.id,
              );
              const matchedLeftIndex =
                matchedLeftId !== undefined
                  ? view.lefts.findIndex((left) => left.id === matchedLeftId)
                  : -1;
              const isMatched = matchedLeftIndex >= 0;
              const pairedText = isMatched ? ` — ${t("player.matching.paired")}` : "";
              return (
                <button
                  key={right.id}
                  type="button"
                  disabled={locked}
                  aria-label={`${t("player.matching.rightAria", {
                    number: num(index + 1),
                    text: tr(right.text),
                  })}${pairedText}`}
                  onClick={() => handleRightClick(right.id)}
                  className={`flex min-h-14 w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left text-xs font-extrabold transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-default sm:text-sm ${
                    isMatched
                      ? "border-[#86F7C7] bg-[#E6FAF2] text-[#075E43]"
                      : "border-white/90 bg-white/90 text-[#0F274A] shadow-xs hover:border-[#7DD3FC]"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      isMatched
                        ? "bg-[#00B06F] text-white"
                        : "bg-[#E6F2FE] text-[#0077CC]"
                    }`}
                  >
                    {isMatched ? num(matchedLeftIndex + 1) : "•"}
                  </span>
                  <span className="min-w-0 flex-1">{tr(right.text)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ---------------- Sequencing ---------------- */}
      {view.kind === "sequencing" ? (
        <ol className="mt-4 space-y-2">
          {order.map((stepId, index) => {
            const step = view.steps.find((candidate) => candidate.id === stepId);
            if (!step) return null;
            return (
              <li
                key={step.id}
                className="flex items-center gap-2 rounded-2xl border-2 border-white/90 bg-white/90 p-2 shadow-xs sm:gap-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E6F2FE] text-xs font-black text-[#0077CC]">
                  {num(index + 1)}
                </span>
                <span className="min-w-0 flex-1 text-xs font-extrabold text-[#0F274A] sm:text-sm">
                  {tr(step.text)}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={locked || index === 0}
                    aria-label={t("player.sequencing.moveUp", { number: num(index + 1) })}
                    onClick={() => moveStep(index, -1)}
                    className="flex size-11 items-center justify-center rounded-xl border border-[#BFE3FF] bg-[#EFF8FF] text-[#0077CC] transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={locked || index === order.length - 1}
                    aria-label={t("player.sequencing.moveDown", { number: num(index + 1) })}
                    onClick={() => moveStep(index, 1)}
                    className="flex size-11 items-center justify-center rounded-xl border border-[#BFE3FF] bg-[#EFF8FF] text-[#0077CC] transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}

      {/* ---------------- Label the picture ---------------- */}
      {view.kind === "label_picture" ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {view.labels.map((label) => {
              const isSelected = selectedLabelId === label.id;
              const isPlaced = Object.values(placements).includes(label.id);
              return (
                <button
                  key={label.id}
                  type="button"
                  disabled={locked}
                  aria-pressed={isSelected}
                  onClick={() => handleLabelChipClick(label.id)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 py-2 text-xs font-extrabold transition active:translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-default ${
                    isSelected
                      ? "border-[#00A2FF] bg-[#00A2FF] text-white shadow-[0_6px_16px_-6px_rgba(0,162,255,0.5)]"
                      : isPlaced
                        ? "border-[#86F7C7] bg-[#E6FAF2] text-[#075E43]"
                        : "border-white/90 bg-white/90 text-[#0F274A] shadow-xs hover:border-[#7DD3FC]"
                  }`}
                >
                  {tr(label.text)}
                  {isPlaced && !isSelected ? (
                    <Check aria-hidden className="size-3.5 text-[#00B06F]" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="relative mx-auto w-full max-w-xl touch-manipulation select-none">
            {imageFailed ? (
              <div className="flex min-h-48 w-full items-center justify-center rounded-2xl border-2 border-dashed border-white/90 bg-white/70 px-4 py-8 text-center text-xs font-bold text-[#47648A]">
                {t("player.labelPicture.imageError")}
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- teacher-provided same-origin public path
              <img
                src={view.imagePath}
                alt={t("player.labelPicture.imageAlt")}
                draggable={false}
                onError={() => setImageFailed(true)}
                className="block h-auto w-full rounded-2xl border-2 border-white/90 bg-white/60 shadow-inner"
              />
            )}

            {view.targets.map((target, index) => {
              const placedLabelId = placements[target.id];
              const placedLabel = placedLabelId
                ? view.labels.find((label) => label.id === placedLabelId)
                : undefined;
              return (
                <button
                  key={target.id}
                  type="button"
                  disabled={locked}
                  aria-label={
                    placedLabel
                      ? t("player.labelPicture.filledHotspot", {
                          number: num(index + 1),
                          label: tr(placedLabel.text),
                        })
                      : t("player.labelPicture.emptyHotspot", { number: num(index + 1) })
                  }
                  onClick={() => handleHotspotClick(target.id)}
                  style={{ left: `${target.xPercent}%`, top: `${target.yPercent}%` }}
                  className={`absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 px-2 text-[11px] font-black shadow-md transition active:scale-95 focus-visible:ring-4 focus-visible:ring-[#43C6FF]/50 focus-visible:outline-none disabled:cursor-default ${
                    placedLabel
                      ? "max-w-[9.5rem] border-[#86F7C7] bg-[#E6FAF2]/95 text-[#075E43]"
                      : selectedLabelId
                        ? "animate-pulse border-[#00A2FF] bg-white/95 text-[#0077CC]"
                        : "border-[#00A2FF] bg-white/95 text-[#0077CC]"
                  }`}
                >
                  {placedLabel ? (
                    <span className="max-w-[8.5rem] truncate">{tr(placedLabel.text)}</span>
                  ) : (
                    <span
                      aria-hidden
                      className="flex size-7 items-center justify-center rounded-full bg-[#E6F2FE]"
                    >
                      {num(index + 1)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ---------------- Result / Submit ---------------- */}
      {result ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          role="status"
          aria-live="polite"
          className={`mt-4 flex flex-col items-center gap-3 rounded-3xl border-2 p-4 text-center sm:flex-row sm:text-left ${
            result.passed
              ? "border-[#86F7C7] bg-[#E6FAF2]/95"
              : "border-[#FFE082] bg-[#FFF8DB]/95"
          }`}
        >
          <RobotMascot mood={result.passed ? "cheering" : "thinking"} size="md" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center justify-center gap-1.5 text-sm font-black text-[#0F274A] sm:justify-start">
              {result.passed ? (
                <Trophy aria-hidden className="size-4 text-[#F59E0B]" />
              ) : (
                <Sparkles aria-hidden className="size-4 text-[#F59E0B]" />
              )}
              {result.passed ? t("player.status.passTitle") : t("player.status.missTitle")}
            </p>
            <p className="mt-1 text-xs font-bold text-[#274F80]">
              {t("player.status.score", {
                correct: num(result.correctCount),
                total: num(result.total),
              })}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#47648A]">
              {result.passed ? t("player.status.passMessage") : t("player.status.missMessage")}
            </p>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleReset(result.passed ? "pass" : "miss")}
              className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-black uppercase focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none ${
                result.passed ? "rbx-btn-play" : "rbx-btn-gold"
              }`}
            >
              <RotateCcw aria-hidden className="size-3.5" />
              {result.passed ? t("player.status.playAgain") : t("player.status.tryAgain")}
            </button>
          </div>
        </motion.div>
      ) : (
        <button
          type="button"
          disabled={isPending || !isComplete}
          onClick={handleSubmit}
          className="rbx-btn-play mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-black uppercase focus-visible:ring-4 focus-visible:ring-[#43C6FF]/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-9"
        >
          <Sparkles aria-hidden className="size-4" />
          {isPending ? t("player.status.submitting") : t("player.status.submit")}
        </button>
      )}
    </div>
  );
}

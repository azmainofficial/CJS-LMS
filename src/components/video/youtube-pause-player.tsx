"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, PlayCircle, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber, pick } from "@/lib/i18n";
import { formatDurationSeconds } from "@/lib/youtube";
import { answerPausePoint } from "@/server/actions/video";

export interface StudentPausePoint {
  id: string;
  timestampSeconds: number;
  promptEn: string;
  promptBn: string;
  options: { en: string; bn: string }[];
}

interface YouTubePausePlayerProps {
  videoId: string;
  youtubeVideoId: string;
  durationSeconds: number;
  initialMaxWatched: number;
  initialCompleted: boolean;
  pausePoints: StudentPausePoint[];
  initialAnsweredIds: string[];
}

interface YTPlayerInstance {
  getCurrentTime(): number;
  getPlayerState(): number;
  pauseVideo(): void;
  playVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: string | HTMLElement,
        options: {
          host?: string;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function YouTubePausePlayer({
  videoId,
  youtubeVideoId,
  durationSeconds,
  initialMaxWatched,
  initialCompleted,
  pausePoints,
  initialAnsweredIds,
}: YouTubePausePlayerProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentVideo");
  const { play } = useGameSound();

  const [answeredIds, setAnsweredIds] = useState<string[]>(initialAnsweredIds);
  const [maxWatched, setMaxWatched] = useState<number>(initialMaxWatched);
  const [completed, setCompleted] = useState<boolean>(initialCompleted);
  const [activePause, setActivePause] = useState<StudentPausePoint | null>(null);
  const [softLockNotice, setSoftLockNotice] = useState<boolean>(false);
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [pauseFeedback, setPauseFeedback] = useState<{
    correct: boolean;
    explanation?: string | null;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const firstOptionRef = useRef<HTMLButtonElement | null>(null);
  const checkpointTitleId = useId();
  const answeredRef = useRef<Set<string>>(new Set(initialAnsweredIds));
  const maxWatchedRef = useRef<number>(initialMaxWatched);
  const activePauseRef = useRef<StudentPausePoint | null>(null);
  const completedRef = useRef<boolean>(initialCompleted);
  const routerRef = useRef(router);
  const playRef = useRef(play);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activePause) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
      firstOptionRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activePause]);

  useEffect(() => {
    answeredRef.current = new Set(answeredIds);
  }, [answeredIds]);

  useEffect(() => {
    activePauseRef.current = activePause;
  }, [activePause]);

  useEffect(() => {
    completedRef.current = completed;
  }, [completed]);

  useEffect(() => {
    routerRef.current = router;
    playRef.current = play;
  }, [router, play]);

  const sendHeartbeat = useCallback(
    async (seconds: number, useBeacon = false) => {
      const payload = JSON.stringify({
        videoId,
        watchedSeconds: Math.min(durationSeconds, Math.max(0, Math.floor(seconds))),
      });

      if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/progress/video", blob);
        return;
      }

      try {
        const res = await fetch("/api/progress/video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          maxWatchedSeconds?: number;
          completed?: boolean;
        };
        if (typeof data.maxWatchedSeconds === "number") {
          maxWatchedRef.current = data.maxWatchedSeconds;
          setMaxWatched(data.maxWatchedSeconds);
        }
        if (data.completed && !completedRef.current) {
          completedRef.current = true;
          setCompleted(true);
          playRef.current("fanfare");
          routerRef.current.refresh();
        }
      } catch {
        // Ignore transient network hiccups; next heartbeat retries.
      }
    },
    [videoId, durationSeconds],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    // Create a clean non-React child mount node so YT.Player replacing it with an <iframe>
    // never collides with React's DOM reconciliation or React 19 `useId()` characters.
    host.innerHTML = "";
    const mountEl = document.createElement("div");
    mountEl.style.width = "100%";
    mountEl.style.height = "100%";
    host.appendChild(mountEl);

    const sortedPoints = [...pausePoints].sort(
      (a, b) => a.timestampSeconds - b.timestampSeconds,
    );

    loadYouTubeIframeApi().then(() => {
      if (cancelled || !window.YT?.Player) return;

      playerRef.current = new window.YT.Player(mountEl, {
        host: "https://www.youtube-nocookie.com",
        videoId: youtubeVideoId,
        playerVars: {
          rel: 0,
          playsinline: 1,
          modestbranding: 1,
        },
        events: {
          onStateChange: (event) => {
            if (window.YT && event.data === window.YT.PlayerState.ENDED) {
              void sendHeartbeat(durationSeconds);
            }
          },
        },
      });

      // Poll every 500ms for pause-point triggers & soft-lock scrubbing guard.
      pollTimer = setInterval(() => {
        const player = playerRef.current;
        if (!player || activePauseRef.current) return;

        let currentTime = 0;
        try {
          currentTime = player.getCurrentTime();
        } catch {
          return;
        }
        if (!Number.isFinite(currentTime) || currentTime < 0) return;

        const earliestUnanswered = sortedPoints.find(
          (p) => !answeredRef.current.has(p.id),
        );

        if (earliestUnanswered) {
          if (currentTime > earliestUnanswered.timestampSeconds + 1.5) {
            player.pauseVideo();
            player.seekTo(Math.max(0, earliestUnanswered.timestampSeconds - 1), true);
            playRef.current("chirp");
            setSoftLockNotice(true);
            setChosenIndex(null);
            setPauseFeedback(null);
            setActivePause(earliestUnanswered);
            return;
          }

          if (currentTime >= earliestUnanswered.timestampSeconds - 0.8) {
            player.pauseVideo();
            playRef.current("chirp");
            setSoftLockNotice(false);
            setChosenIndex(null);
            setPauseFeedback(null);
            setActivePause(earliestUnanswered);
            return;
          }
        }

        if (currentTime > maxWatchedRef.current) {
          maxWatchedRef.current = Math.floor(currentTime);
        }
      }, 500);

      // Heartbeat every 10s
      heartbeatTimer = setInterval(() => {
        const player = playerRef.current;
        if (!player) return;
        try {
          const tNow = player.getCurrentTime();
          if (tNow > 0) {
            void sendHeartbeat(Math.max(tNow, maxWatchedRef.current));
          }
        } catch {
          // Player not ready yet
        }
      }, 10_000);
    });

    const handleVisibilityOrUnload = () => {
      if (maxWatchedRef.current > 0) {
        void sendHeartbeat(maxWatchedRef.current, true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrUnload);
    window.addEventListener("beforeunload", handleVisibilityOrUnload);

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", handleVisibilityOrUnload);
      window.removeEventListener("beforeunload", handleVisibilityOrUnload);
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
      host.innerHTML = "";
    };
  }, [youtubeVideoId, durationSeconds, pausePoints, sendHeartbeat]);

  function handleAnswerPause() {
    if (!activePause || chosenIndex === null) return;
    startTransition(async () => {
      const res = await answerPausePoint({
        pausePointId: activePause.id,
        selectedIndex: chosenIndex,
      });
      if (!res.ok) return;

      if (!res.correct) {
        play("wrong");
        setPauseFeedback({ correct: false });
        return;
      }

      play("correct");
      const explanation =
        locale === "bn" ? res.explanationBn : res.explanationEn;
      setPauseFeedback({ correct: true, explanation });
      setAnsweredIds((prev) =>
        prev.includes(activePause.id) ? prev : [...prev, activePause.id],
      );
      if (res.videoCompleted) {
        completedRef.current = true;
        setCompleted(true);
        play("fanfare");
        router.refresh();
      }
    });
  }

  function handleContinueVideo() {
    play("unlock");
    setActivePause(null);
    setSoftLockNotice(false);
    setChosenIndex(null);
    setPauseFeedback(null);
    try {
      playerRef.current?.playVideo();
    } catch {
      // User can press play manually on mobile Safari if autoplay is blocked.
    }
  }

  const watchPercent =
    durationSeconds > 0
      ? Math.min(100, Math.round((maxWatched / durationSeconds) * 100))
      : 0;

  return (
    <div className="space-y-4">
      <div className="relative aspect-video overflow-hidden rounded-3xl border-[3px] border-white/90 bg-[#0B1728] shadow-[0_14px_34px_-12px_rgba(10,62,128,0.28)]">
        <div ref={hostRef} className="size-full" />
      </div>

      {/* Top-Layer Native Modal Pause-Point Checkpoint (never clipped by aspect-video on mobile) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={checkpointTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setActivePause(null);
          setSoftLockNotice(false);
          setChosenIndex(null);
          setPauseFeedback(null);
        }}
        className="m-auto w-[min(calc(100vw-1.5rem),28rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-transparent p-0 backdrop:bg-[#0B2240]/65 backdrop:backdrop-blur-md"
      >
        {activePause ? (
          <div className="rbx-callout w-full overflow-hidden rounded-3xl">
            <div className="rbx-callout-header-active flex items-center justify-between gap-2 px-4 py-2.5 text-[11px] font-black tracking-wide text-white uppercase">
              <span>
                🤖 {t("checkpointAt", { time: formatDurationSeconds(activePause.timestampSeconds) })}
              </span>
              <Sparkles aria-hidden className="size-3.5 text-[#FFE552]" />
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              {softLockNotice ? (
                <p className="flex items-center gap-1.5 rounded-2xl border border-[#FFE082] bg-[#FFF8DB] px-3 py-2 text-xs font-extrabold text-[#B45309]">
                  <AlertCircle aria-hidden className="size-4 shrink-0 text-[#F59E0B]" />
                  {t("softLockMessage")}
                </p>
              ) : null}

              <h3
                id={checkpointTitleId}
                className="text-sm font-black leading-snug text-[#0F274A] sm:text-base"
              >
                {pick(locale, { en: activePause.promptEn, bn: activePause.promptBn })}
              </h3>

              <div className="space-y-2">
                {activePause.options.map((opt, idx) => {
                  const isPicked = chosenIndex === idx;
                  return (
                    <button
                      key={idx}
                      ref={idx === 0 ? firstOptionRef : undefined}
                      type="button"
                      disabled={pauseFeedback?.correct}
                      onClick={() => {
                        play("pop");
                        setChosenIndex(idx);
                        if (pauseFeedback && !pauseFeedback.correct) setPauseFeedback(null);
                      }}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left text-xs font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF] ${
                        isPicked
                          ? "border-[#00A2FF] bg-[#E8F6FF] text-[#0062B0] shadow-xs"
                          : "border-white/90 bg-white/85 text-[#0F274A] hover:border-[#7DD3FC]"
                      }`}
                    >
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                          isPicked
                            ? "bg-[#00A2FF] text-white"
                            : "bg-[#E6F2FE] text-[#0077CC]"
                        }`}
                      >
                        {OPTION_LETTERS[idx] ?? idx + 1}
                      </span>
                      <span>{pick(locale, opt)}</span>
                    </button>
                  );
                })}
              </div>

              {pauseFeedback ? (
                <p
                  role="status"
                  className={
                    pauseFeedback.correct
                      ? "rounded-2xl border border-[#86F7C7] bg-[#E6FAF2] px-3 py-2 text-xs font-black text-[#007547]"
                      : "rounded-2xl border border-[#FFADC3] bg-[#FFF0F4] px-3 py-2 text-xs font-black text-[#C21242]"
                  }
                >
                  {pauseFeedback.correct
                    ? pauseFeedback.explanation || t("correctAnswer")
                    : t("tryAgainAnswer")}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-1">
                {pauseFeedback?.correct ? (
                  <button
                    type="button"
                    onClick={handleContinueVideo}
                    className="rbx-btn-play min-h-11 rounded-full px-5 py-2 text-xs font-black uppercase"
                  >
                    {t("continueVideo")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={chosenIndex === null || isPending}
                    onClick={handleAnswerPause}
                    className="rbx-btn-blue min-h-11 rounded-full px-5 py-2 text-xs font-black uppercase disabled:opacity-50"
                  >
                    {t("checkAnswer")}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </dialog>

      {/* Frosted Glass Video Progress Bar & Checkpoint Counter */}
      <div className="rbx-track space-y-2 rounded-2xl px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-black text-[#0F274A]">
            {completed ? (
              <CheckCircle2 aria-hidden className="size-4 text-[#00B06F]" />
            ) : (
              <PlayCircle aria-hidden className="size-4 text-[#00A2FF]" />
            )}
            {completed
              ? t("videoComplete")
              : t("watchProgress", { percent: formatNumber(watchPercent, locale) })}
          </span>
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-black text-[#274F80]">
            {t("checkpointsProgress", {
              done: formatNumber(answeredIds.length, locale),
              total: formatNumber(pausePoints.length, locale),
            })}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 p-0.5 shadow-inner">
          <div
            className="rbx-xp-fill h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.max(completed ? 100 : 4, watchPercent)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

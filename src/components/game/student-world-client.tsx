"use client";

import { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  Box,
  Check,
  Compass,
  List,
  Lock,
  Map as MapIcon,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BadgeMedallionCard } from "@/components/game/badge-medallion-card";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobloxStoryMap } from "@/components/game/roblox-story-map";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";
import type {
  WorldDioramaHandle,
  WorldDioramaStop,
} from "@/components/game/world-diorama-3d";
import type { AppLocale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/lib/i18n";
import type { AvatarConfig } from "@/lib/validation/avatar";

const WorldDiorama3D = dynamic(
  () => import("@/components/game/world-diorama-3d").then((m) => m.WorldDiorama3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3">
        <RobotMascot mood="happy" size="lg" />
      </div>
    ),
  },
);

export interface ClientCourseWorld {
  courseId: string;
  slug: string;
  title: string;
  regionName: string;
  description: string;
  themeKey: string;
  stops: WorldDioramaStop[];
}

export interface ClientEarnedBadge {
  id: string;
  title: string;
  description: string;
  awardedAt?: string | null;
}

export interface ClientUpcomingBadge {
  id: string;
  title: string;
  description: string;
}

interface StudentWorldClientProps {
  studentAvatar?: AvatarConfig | null;
  regions: ClientCourseWorld[];
  initialCourseId?: string;
  showBackToHome?: boolean;
  badges: ClientEarnedBadge[];
  upcomingBadges?: ClientUpcomingBadge[];
}

const TIP_KEYS = ["tip1", "tip2", "tip3", "tip4"] as const;

/**
 * Clean, Bright, Kid-Friendly Roblox-Style 3D Student World Client!
 * - Zero cluttered dark boxes: crisp white toy HUD pills over vibrant sunny blue sky
 * - Easy-Tap Bottom Stage Selector Bar (`1 · 2 · 3...`) + BIG Iconic Roblox Green `▶ PLAY` button
 * - Tap any stage pill OR click any 3D island to focus & play immediately
 * - 3D World / Card Map / List View switcher + friendly clickable Bibo buddy + confetti trophy button
 */
export function StudentWorldClient({
  studentAvatar,
  regions,
  initialCourseId,
  showBackToHome = false,
  badges,
  upcomingBadges = [],
}: StudentWorldClientProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentDashboard");
  const tMap = useTranslations("StoryMap");
  const tBibo = useTranslations("BiboBuddy");
  const { play } = useGameSound();
  const reducedMotion = useReducedMotion();

  const dioramaRef = useRef<WorldDioramaHandle | null>(null);
  const badgeDialogRef = useRef<HTMLDialogElement | null>(null);
  const badgeDialogTitleId = useId();
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [inspectedBadgeId, setInspectedBadgeId] = useState<string | null>(null);
  const inspectedBadge =
    badges.find((b) => b.id === inspectedBadgeId) ?? null;

  useEffect(() => {
    const dialog = badgeDialogRef.current;
    if (!dialog) return;
    if (badgesOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [badgesOpen]);

  const [activeCourseId, setActiveCourseId] = useState<string>(
    initialCourseId ?? regions[0]?.courseId ?? "",
  );
  const [viewMode, setViewMode] = useState<"3d" | "map" | "list">("3d");
  const activeRegion =
    regions.find((r) => r.courseId === activeCourseId) ?? regions[0] ?? null;

  const activeStops = activeRegion?.stops ?? [];
  const defaultStop =
    activeStops.find((s) => s.status === "available") ?? activeStops[0] ?? null;

  const [selectedStopId, setSelectedStopId] = useState<string | null>(
    defaultStop?.id ?? null,
  );
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [biboBubbleOpen, setBiboBubbleOpen] = useState(false);
  const [biboTipIdx, setBiboTipIdx] = useState(-1);
  const [biboHop, setBiboHop] = useState(0);

  const selectedStop =
    activeStops.find((s) => s.id === selectedStopId) ?? defaultStop;

  function handleSelectRegion(region: ClientCourseWorld) {
    play("pop");
    setActiveCourseId(region.courseId);
    const next =
      region.stops.find((s) => s.status === "available") ?? region.stops[0] ?? null;
    setSelectedStopId(next?.id ?? null);
  }

  function handleSelectStage(stop: WorldDioramaStop) {
    setSelectedStopId(stop.id);
    if (viewMode === "3d") {
      dioramaRef.current?.focusStop(stop.id);
    } else if (viewMode === "map") {
      document
        .getElementById(`story-stage-${stop.id}`)
        ?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    }
    if (stop.status === "locked") {
      play("wrong");
    } else {
      play("pop");
    }
  }

  function handleLaunchMission(stop: WorldDioramaStop) {
    if (stop.status === "locked") {
      play("wrong");
      return;
    }
    play("unlock");
    router.push(`/student/missions/${stop.id}`);
  }

  function handlePokeBibo() {
    play("chirp");
    setBiboHop((h) => h + 1);
    if (!biboBubbleOpen) {
      setBiboBubbleOpen(true);
      setBiboTipIdx(-1);
    } else {
      setBiboTipIdx((i) => i + 1);
    }
  }

  if (!activeRegion) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-16">
        <div className="rbx-panel w-full rounded-3xl p-8 text-center">
          <Compass aria-hidden className="mx-auto size-14 text-[#00A2FF]" />
          <h1 className="mt-4 text-2xl font-black text-[#0F274A]">{t("emptyTitle")}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-[#475569]">
            {t("emptySubtitle")}
          </p>
        </div>
      </div>
    );
  }

  const biboMessage =
    biboTipIdx < 0
      ? tBibo("context.course")
      : tBibo(`tips.${TIP_KEYS[biboTipIdx % TIP_KEYS.length]}`);

  return (
    <div className="relative flex min-h-[calc(100vh-4.25rem)] w-full flex-1 flex-col overflow-x-clip">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* =====================================================================
          LAYER 1: FULL-SCREEN ROBLOX OBBY 3D CANVAS (3D mode only)
         ===================================================================== */}
      {viewMode === "3d" ? (
        <div className="absolute inset-0 z-0">
          <WorldDiorama3D
            ref={dioramaRef}
            stops={activeStops}
            selectedStopId={selectedStop?.id ?? null}
            themeKey={activeRegion.themeKey}
            onSelectStop={(stop) => setSelectedStopId(stop.id)}
            onLaunchMission={handleLaunchMission}
            onWebglFallback={() => setViewMode("map")}
          />
        </div>
      ) : null}

      {/* =====================================================================
          LAYER 2: SLEEK FLOATING WIDGET TOOLBAR (Worlds | Title | 3D/Map/List)
         ===================================================================== */}
      <div className="pointer-events-none relative z-20 mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-3 pt-3 sm:px-5 sm:pt-4">
        {/* LEFT WIDGET: Back Button OR Frosted Glass World Switcher Pill */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {showBackToHome ? (
            <Link
              href="/student"
              onClick={() => play("click")}
              className="rbx-btn-white inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black"
            >
              <ArrowLeft aria-hidden className="size-3.5 text-[#008AE6]" />
              {tMap("backToDashboard")}
            </Link>
          ) : regions.length > 1 ? (
            <div
              className="rbx-pill inline-flex flex-wrap items-center gap-1 rounded-full p-1"
              role="tablist"
            >
              {regions.map((reg) => {
                const active = reg.courseId === activeRegion.courseId;
                return (
                  <button
                    key={reg.courseId}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectRegion(reg)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
                      active
                        ? reg.themeKey === "citadel"
                          ? "rbx-btn-purple"
                          : "rbx-btn-blue"
                        : "text-[#1E3B63] hover:bg-white/65 hover:text-[#0F274A]"
                    }`}
                  >
                    <span aria-hidden>{reg.themeKey === "citadel" ? "⚡" : "🤖"}</span>
                    <span>{reg.regionName}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* CENTER WIDGET: Frosted Glass World Title Pill */}
        <div className="rbx-pill pointer-events-auto hidden items-center gap-2 rounded-full px-4 py-2 md:flex">
          <span className="text-[11px] font-black tracking-wider text-[#274F80] uppercase">
            {activeRegion.regionName}
          </span>
          <span aria-hidden className="text-[#00A2FF]">•</span>
          <h1 className="text-sm font-black text-[#0F274A]">{activeRegion.title}</h1>
        </div>

        {/* RIGHT WIDGET: Frosted Glass 3D / Story Map / List Pill */}
        <div className="rbx-pill pointer-events-auto inline-flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => {
              play("click");
              setViewMode("3d");
            }}
            aria-pressed={viewMode === "3d"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
              viewMode === "3d"
                ? "rbx-btn-blue"
                : "text-[#3B5980] hover:bg-white/65 hover:text-[#0F274A]"
            }`}
          >
            <Box aria-hidden className="size-3.5" />
            <span>{t("orbit3dMode")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              play("click");
              setViewMode("map");
            }}
            aria-pressed={viewMode === "map"}
            aria-label={tMap("mapView")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
              viewMode === "map"
                ? "rbx-btn-blue"
                : "text-[#3B5980] hover:bg-white/65 hover:text-[#0F274A]"
            }`}
          >
            <MapIcon aria-hidden className="size-3.5" />
            <span className="hidden sm:inline">{tMap("mapView")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              play("click");
              setViewMode("list");
            }}
            aria-pressed={viewMode === "list"}
            aria-label={tMap("listView")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition ${
              viewMode === "list"
                ? "rbx-btn-blue"
                : "text-[#3B5980] hover:bg-white/65 hover:text-[#0F274A]"
            }`}
          >
            <List aria-hidden className="size-3.5" />
            <span className="hidden sm:inline">{tMap("listView")}</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          INTERACTIVE ROBLOX WINDING STORY MAP OR LIST VIEW (below top bar)
         ===================================================================== */}
      {viewMode === "map" ? (
        <div className="relative z-10 mx-auto w-full flex-1 px-3 pt-5 pb-36 sm:px-5 lg:pb-28">
          <RobloxStoryMap
            regionName={activeRegion.regionName}
            courseTitle={activeRegion.title}
            themeKey={activeRegion.themeKey}
            stops={activeStops}
            selectedStopId={selectedStop?.id ?? null}
            studentAvatar={studentAvatar}
            onSelectStop={(stop) => setSelectedStopId(stop.id)}
            onLaunchMission={handleLaunchMission}
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-36 lg:pb-28">
          <ol className="space-y-3">
            {activeStops.map((stop) => {
              const isLocked = stop.status === "locked";
              return (
                <li key={stop.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStopId(stop.id);
                      handleLaunchMission(stop);
                    }}
                    className={`rbx-panel flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-left transition ${
                      isLocked ? "cursor-not-allowed opacity-70" : "hover:border-[#00A2FF]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl font-black text-white ${
                          stop.status === "completed"
                            ? "bg-[#00B06F]"
                            : stop.status === "available"
                              ? "bg-[#00A2FF]"
                              : "bg-[#CBD5E1] text-[#64748B]"
                        }`}
                      >
                        {stop.status === "completed" ? (
                          <Check aria-hidden className="size-5 stroke-[3]" />
                        ) : isLocked ? (
                          <Lock aria-hidden className="size-4" />
                        ) : (
                          formatNumber(stop.position, locale)
                        )}
                      </span>
                      <div>
                        <p className="text-[11px] font-black text-[#008FE6]">
                          {tMap("chapterNumber", {
                            number: formatNumber(stop.position, locale),
                          })}{" "}
                          •{" "}
                          <span className="text-[#D97706]">
                            +{formatNumber(stop.xpReward, locale)} XP
                          </span>
                        </p>
                        <p className="text-sm font-black text-[#0F274A]">{stop.title}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black ${
                        isLocked ? "bg-[#F1F5F9] text-[#64748B]" : "rbx-btn-play"
                      }`}
                    >
                      {isLocked ? tMap("status.locked") : t("playMission")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {/* =====================================================================
          FROSTED GLASS LEFT-EDGE CAMERA CONTROLLER CAPSULE (3D mode only)
         ===================================================================== */}
      {viewMode === "3d" ? (
        <div className="rbx-pill pointer-events-auto absolute top-24 left-3 z-20 flex flex-col gap-1 rounded-full p-1 sm:left-5">
          <button
            type="button"
            onClick={() => {
              play("click");
              dioramaRef.current?.zoomIn();
            }}
            aria-label={t("cameraZoomIn")}
            title={t("cameraZoomIn")}
            className="flex size-9 items-center justify-center rounded-full text-[#15315B] transition hover:bg-white/75 hover:text-[#008AE6] active:scale-90"
          >
            <Plus aria-hidden className="size-4 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => {
              play("click");
              dioramaRef.current?.zoomOut();
            }}
            aria-label={t("cameraZoomOut")}
            title={t("cameraZoomOut")}
            className="flex size-9 items-center justify-center rounded-full text-[#15315B] transition hover:bg-white/75 hover:text-[#008AE6] active:scale-90"
          >
            <Minus aria-hidden className="size-4 stroke-[2.5]" />
          </button>
          <div aria-hidden className="mx-2 h-px bg-white/75" />
          <button
            type="button"
            onClick={() => {
              play("click");
              dioramaRef.current?.resetCamera();
            }}
            aria-label={t("cameraReset")}
            title={t("cameraReset")}
            className="flex size-9 items-center justify-center rounded-full text-[#D97706] transition hover:bg-[#FFF6CC]/80 active:scale-90"
          >
            <RotateCcw aria-hidden className="size-4 stroke-[2.5]" />
          </button>
        </div>
      ) : null}

      {/* =====================================================================
          BOTTOM FROSTED LIQUID-GLASS WIDGET DOCK
         ===================================================================== */}
      <div
        className={`pointer-events-none z-20 flex w-full flex-wrap items-end justify-between gap-3 px-3 sm:px-5 ${
          viewMode === "3d"
            ? "relative mt-auto pb-22 lg:pb-5"
            : "fixed right-0 bottom-20 left-0 lg:bottom-4"
        }`}
      >
        {/* BOTTOM-LEFT WIDGET: Frosted Glass Badge Showcase Trigger Pill */}
        <button
          type="button"
          onClick={() => {
            play("pop");
            setBadgesOpen(true);
          }}
          aria-haspopup="dialog"
          className="rbx-panel pointer-events-auto hidden items-center gap-2.5 rounded-full py-2 pr-4 pl-2 text-left transition hover:-translate-y-0.5 active:translate-y-0.5 lg:inline-flex"
        >
          <span className="rbx-btn-gold flex size-10 shrink-0 items-center justify-center rounded-full">
            <Award aria-hidden className="size-5" />
          </span>
          <div>
            <p className="text-xs font-black text-[#0F274A]">
              {t("badgesHeading", { count: formatNumber(badges.length, locale) })}
            </p>
            <p className="flex items-center gap-1 text-[10px] font-extrabold text-[#B45309]">
              <Star aria-hidden className="size-3 fill-[#FFC400] text-[#F59E0B]" />
              {t("openBadgesHint")}
            </p>
          </div>
        </button>

        {/* BOTTOM-CENTER WIDGET: Frosted Glass Circular Stage Selector + Single Contextual PLAY Pill */}
        {activeStops.length > 0 ? (
          <div className="rbx-panel pointer-events-auto mx-auto flex max-w-[calc(100vw-1.5rem)] flex-col items-center justify-center gap-2 rounded-3xl p-2 sm:max-w-full sm:flex-row sm:gap-3 sm:rounded-full sm:py-1.5 sm:pr-2.5 sm:pl-2">
            {/* Circular Glossy Stage Pills (padded so glow & selection ring never clip or scroll) */}
            <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto px-2 py-1 sm:max-w-[360px] sm:gap-2.5 sm:py-1.5">
              {activeStops.map((stop) => {
                const isSelected = selectedStop?.id === stop.id;
                const isCompleted = stop.status === "completed";
                const isAvailable = stop.status === "available";
                const isLocked = stop.status === "locked";

                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => handleSelectStage(stop)}
                    title={stop.title}
                    className={`relative flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-black transition active:scale-95 ${
                      isCompleted
                        ? "rbx-btn-play"
                        : isAvailable
                          ? "rbx-btn-blue"
                          : "border border-white/80 bg-white/60 text-[#64748B] shadow-xs"
                    } ${
                      isSelected
                        ? "scale-105 ring-[3px] ring-[#FFD43B] ring-offset-2 ring-offset-white/70"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  >
                    {isCompleted ? (
                      <Check aria-hidden className="size-4 stroke-[3.5]" />
                    ) : isLocked ? (
                      <Lock aria-hidden className="size-3.5" />
                    ) : (
                      formatNumber(stop.position, locale)
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Stage Preview + Single PLAY CTA (hidden on md+ in 3D mode where floating island callout owns PLAY) */}
            {selectedStop ? (
              <div
                className={`flex w-full items-center justify-between gap-2.5 border-t border-white/80 pt-2 sm:w-auto sm:justify-start sm:gap-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3 ${
                  viewMode === "3d" ? "md:hidden" : ""
                }`}
              >
                <div className="min-w-0 max-w-[185px] text-left">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7D6]/90 px-2 py-0.5 text-[10px] font-black text-[#B45309]">
                    <Sparkles aria-hidden className="size-3 text-[#F59E0B]" />+
                    {formatNumber(selectedStop.xpReward, locale)} XP
                  </span>
                  <p className="mt-0.5 truncate text-xs font-black text-[#0F274A]">
                    {selectedStop.title}
                  </p>
                </div>

                {selectedStop.status === "locked" ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-4 py-2.5 text-xs font-black text-[#64748B]">
                    <Lock aria-hidden className="size-3.5 text-[#F59E0B]" />
                    {tMap("status.locked")}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleLaunchMission(selectedStop)}
                    className="rbx-btn-play inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black tracking-wide uppercase sm:px-5 sm:text-sm"
                  >
                    <Play aria-hidden className="size-4 fill-current" />
                    {t("playMission")}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* BOTTOM-RIGHT WIDGET: Frosted Glass Talking Bibo Buddy */}
        <div className="pointer-events-auto flex items-end gap-2">
          <AnimatePresence>
            {biboBubbleOpen ? (
              <motion.div
                key={`bibo-${biboTipIdx}`}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.94 }}
                className="rbx-callout relative max-w-[235px] overflow-hidden rounded-3xl text-[#0F274A]"
              >
                <div className="rbx-callout-header-active flex items-center justify-between px-3.5 py-1.5 text-[10px] font-black tracking-wider text-white uppercase">
                  <span>🤖 {tBibo("name")}</span>
                  <button
                    type="button"
                    onClick={() => {
                      play("click");
                      setBiboBubbleOpen(false);
                    }}
                    aria-label={tBibo("closeBubble")}
                    className="rounded-full p-0.5 text-white/85 hover:bg-white/20 hover:text-white"
                  >
                    <X aria-hidden className="size-3" />
                  </button>
                </div>
                <div className="px-3.5 py-2.5 text-xs font-bold leading-snug">
                  <p>{biboMessage}</p>
                  <button
                    type="button"
                    onClick={handlePokeBibo}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-black text-[#0077CC] hover:bg-white"
                  >
                    {tBibo("nextTip")}
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <motion.button
            type="button"
            key={biboHop}
            onClick={handlePokeBibo}
            aria-label={tBibo("pokeLabel")}
            title={tBibo("pokeLabel")}
            animate={reducedMotion || biboHop === 0 ? undefined : { y: [0, -12, 0] }}
            transition={{ duration: 0.36 }}
            className="rbx-panel relative flex size-14 items-center justify-center rounded-full transition hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <span
              aria-hidden
              className="absolute top-0 right-0 size-3.5 rounded-full border-2 border-white bg-[#10C874] shadow-xs"
            />
            <RobotMascot mood={biboBubbleOpen ? "cheering" : "happy"} size="sm" />
          </motion.button>
        </div>
      </div>
      {/* =====================================================================
          NATIVE TOP-LAYER BADGE SHOWCASE DIALOG
         ===================================================================== */}
      <dialog
        ref={badgeDialogRef}
        aria-labelledby={badgeDialogTitleId}
        onClose={() => {
          setBadgesOpen(false);
          setInspectedBadgeId(null);
        }}
        onClick={(e) => {
          const dialog = badgeDialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) {
            setBadgesOpen(false);
            setInspectedBadgeId(null);
          }
        }}
        className="m-auto w-[min(calc(100vw-1.5rem),34rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-transparent p-0 backdrop:bg-[#0B2240]/60 backdrop:backdrop-blur-md"
      >
        <div className="rbx-callout overflow-hidden rounded-3xl text-[#0F274A]">
          <div className="rbx-callout-header-active flex items-center justify-between gap-3 px-5 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-2xl bg-white/20">
                <Award aria-hidden className="size-5 text-[#FFE552]" />
              </span>
              <div>
                <h2 id={badgeDialogTitleId} className="text-base font-black leading-tight">
                  {t("badgesHeading", { count: formatNumber(badges.length, locale) })}
                </h2>
                <p className="text-[11px] font-semibold text-white/90">
                  {t("badgesShowcaseSubtitle")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                play("click");
                setBadgesOpen(false);
                setInspectedBadgeId(null);
              }}
              aria-label={t("closeBadgesDialog")}
              className="flex size-11 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="space-y-5 p-5">
            {inspectedBadge ? (
              <BadgeMedallionCard
                badge={inspectedBadge}
                earnedDateLabel={
                  inspectedBadge.awardedAt
                    ? t("badgeEarnedOn", {
                        date: formatDate(new Date(inspectedBadge.awardedAt), locale),
                      })
                    : null
                }
                criteriaHeading={t("badgeCriteriaHeading")}
                tiltHint={t("badgeTiltHint")}
                celebrateLabel={t("celebrateBadgesButton")}
                backLabel={t("backToAllBadges")}
                onCelebrate={() => {
                  play("fanfare");
                  setConfettiTrigger((c) => c + 1);
                }}
                onBack={() => {
                  play("click");
                  setInspectedBadgeId(null);
                }}
              />
            ) : (
              <>
                {badges.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/75 p-5 text-center">
                    <Award aria-hidden className="mx-auto size-9 text-[#F59E0B]" />
                    <p className="mt-2 text-xs font-bold text-[#47648A]">{t("noBadgesYet")}</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-black tracking-wider text-[#007547] uppercase">
                        {t("earnedBadgesSection")}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          play("fanfare");
                          setConfettiTrigger((c) => c + 1);
                        }}
                        className="rbx-btn-gold inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black"
                      >
                        <Sparkles aria-hidden className="size-3.5" />
                        {t("celebrateBadgesButton")}
                      </button>
                    </div>

                    <ul className="space-y-2">
                      {badges.map((badge) => (
                        <li key={badge.id}>
                          <button
                            type="button"
                            onClick={() => {
                              play("pop");
                              setInspectedBadgeId(badge.id);
                            }}
                            className="flex w-full items-start justify-between gap-3 rounded-2xl border border-[#86F7C7] bg-[#E6FAF2]/80 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#00B06F] hover:bg-[#E6FAF2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007547]"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <span className="rbx-btn-gold mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                                <Star
                                  aria-hidden
                                  className="size-4 fill-[#4A2500] text-[#4A2500]"
                                />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-black text-[#0F274A]">{badge.title}</p>
                                <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[#3B5980]">
                                  {badge.description}
                                </p>
                                {badge.awardedAt ? (
                                  <p className="mt-1 text-[11px] font-bold text-[#007547]">
                                    {t("badgeEarnedOn", {
                                      date: formatDate(new Date(badge.awardedAt), locale),
                                    })}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <span className="mt-1 shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black text-[#006940]">
                              {t("inspectBadgeButton")}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {upcomingBadges.length > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-black tracking-wider text-[#47648A] uppercase">
                      {t("upcomingBadgesSection")}
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {upcomingBadges.map((badge) => (
                        <li
                          key={badge.id}
                          className="flex items-start gap-2.5 rounded-2xl border border-white/90 bg-white/75 p-3 opacity-85"
                        >
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#E2E8F0] text-[#64748B]">
                            <Lock aria-hidden className="size-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#0F274A]">{badge.title}</p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-[#47648A]">
                              {badge.description}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}

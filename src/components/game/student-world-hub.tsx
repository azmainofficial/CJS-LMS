"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Box,
  Check,
  Cloud,
  Compass,
  Flag,
  Lock,
  Map as MapIcon,
  Palette,
  Play,
  Rocket,
  Sparkles,
  Star,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { Bibo3DScene } from "@/components/game/bibo-3d-scene";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobotMascot } from "@/components/game/robot-mascot";
import { ScrollQuestRail, ScrollStage } from "@/components/game/scroll-quest-track";
import { useGameSound } from "@/components/game/sound-provider";
import { SpriteStackCanvas } from "@/components/game/sprite-stack-canvas";
import type { StoryMapStop } from "@/components/story-map/story-map-view";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import type { AvatarConfig } from "@/lib/validation/avatar";

const LevelFlowchart3D = dynamic(
  () =>
    import("@/components/story-map/level-flowchart-3d").then((m) => m.LevelFlowchart3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[360px] items-center justify-center rounded-3xl bg-white/60 sm:h-[420px]">
        <RobotMascot mood="happy" size="md" />
      </div>
    ),
  },
);

export interface HubCourseRegion {
  courseId: string;
  slug: string;
  title: string;
  regionName: string;
  themeKey: string;
  stops: StoryMapStop[];
}

export interface HubEarnedBadge {
  id: string;
  title: string;
  description: string;
}

export interface StudentWorldHubProps {
  studentName: string;
  avatar?: AvatarConfig | null;
  xp: number;
  level: number;
  nextLevelXp: number;
  levelPercent: number;
  nextMission: {
    id: string;
    position: number;
    title: string;
    regionName: string;
    xpReward: number;
    courseId: string;
  } | null;
  regions: HubCourseRegion[];
  badges: HubEarnedBadge[];
}

// Vertical wave offsets (px) for floating cloud islands so the quest path swoops across the sky
const ISLAND_Y_OFFSETS = [46, 8, 42, 0, 38, 12] as const;

function CloudBase({ isActive, isLocked }: { isActive: boolean; isLocked: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 180 72"
      className={`pointer-events-none h-16 w-40 transition-transform duration-300 ${
        isActive ? "scale-105" : ""
      }`}
    >
      {/* Soft sky drop shadow under cloud */}
      <ellipse
        cx="90"
        cy="63"
        rx="62"
        ry="7"
        fill={isActive ? "#7C2A90" : "#64748B"}
        opacity={isActive ? "0.18" : "0.12"}
      />
      {/* Fluffy cloud body */}
      <path
        d="M32 56 H148 C163 56 172 47 172 37 C172 27 161 20 148 22 C143 10 130 4 115 8 C106 1 88 1 78 10 C65 7 51 13 48 24 C30 22 14 31 14 43 C14 51 22 56 32 56 Z"
        fill={isLocked ? "#EDF2FA" : "#FFFFFF"}
        stroke={isActive ? "#D8B4FE" : "#DCE7F7"}
        strokeWidth="3"
      />
      {/* Inner sunlit cloud highlight */}
      <path
        d="M42 46 H138 C148 46 154 41 154 35 C154 30 148 26 140 27"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        opacity={isLocked ? "0.45" : "0.9"}
      />
    </svg>
  );
}

/**
 * Creative Juniors Interactive Cloud-Island & 3D Game World Hub (`/student`).
 * Brings the Nano Banana floating sky-island world directly to the student home page:
 * - Hero Command Deck (Avatar + interactive 3D Bibo + Rainbow XP bar + instant Play CTA)
 * - Full interactive Cloud-Island World Stage with Region Switcher + live 3D WebGL Orbit toggle
 * - Clickable islands with SFX, bouncing Bibo on the active island, and mission launch dock
 * - Celebration Trophy & Badge Shelf with confetti burst
 */
export function StudentWorldHub({
  studentName,
  avatar,
  xp,
  level,
  nextLevelXp,
  levelPercent,
  nextMission,
  regions,
  badges,
}: StudentWorldHubProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentDashboard");
  const tMap = useTranslations("StoryMap");
  const { play } = useGameSound();
  const reducedMotion = useReducedMotion();

  const initialRegionId = nextMission?.courseId ?? regions[0]?.courseId ?? "";
  const [activeRegionId, setActiveRegionId] = useState<string>(initialRegionId);
  const [stageMode, setStageMode] = useState<"cloud" | "3d">("cloud");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(
    nextMission?.id ?? regions[0]?.stops[0]?.id ?? null,
  );
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [confettiCount, setConfettiCount] = useState(0);

  const activeRegion =
    regions.find((r) => r.courseId === activeRegionId) ?? regions[0] ?? null;

  const activeStops = activeRegion?.stops ?? [];
  const selectedStop =
    activeStops.find((s) => s.id === selectedStopId) ??
    activeStops.find((s) => s.status === "available") ??
    activeStops[0] ??
    null;

  const totalMissionsAll = regions.reduce((sum, r) => sum + r.stops.length, 0);
  const completedMissionsAll = regions.reduce(
    (sum, r) => sum + r.stops.filter((s) => s.status === "completed").length,
    0,
  );
  const overallPercent =
    totalMissionsAll > 0 ? Math.round((completedMissionsAll / totalMissionsAll) * 100) : 0;

  function handleSelectRegion(region: HubCourseRegion) {
    play("pop");
    setActiveRegionId(region.courseId);
    const preferred =
      region.stops.find((s) => s.status === "available") ?? region.stops[0] ?? null;
    setSelectedStopId(preferred?.id ?? null);
  }

  function handleIslandClick(stop: StoryMapStop) {
    setSelectedStopId(stop.id);
    if (stop.status === "locked") {
      play("wrong");
      setShakingId(stop.id);
      window.setTimeout(() => setShakingId((cur) => (cur === stop.id ? null : cur)), 420);
      return;
    }
    if (selectedStop?.id === stop.id) {
      play("unlock");
      router.push(`/student/missions/${stop.id}`);
    } else {
      play("pop");
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <ScrollQuestRail />
      <ConfettiBurst trigger={confettiCount} />

      {/* =====================================================================
          1. HERO COMMAND DECK + SIDE MISSION RADAR (Nano Banana 2-Column Layout)
         ===================================================================== */}
      <section className="grid gap-4 lg:grid-cols-[1fr_290px]">
        {/* Left: Hero Command Deck */}
        <header className="game-card-3d relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FFF9EC] via-white to-[#EEFCF9] p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4">
              {/* Student Avatar + Level Badge */}
              <Link
                href="/student/avatar"
                onClick={() => play("click")}
                className="group relative shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#009B85]"
                title={t("customizeAvatar")}
              >
                <AvatarRenderer
                  avatar={avatar}
                  size="lg"
                  className="border-4 border-[#009B85] shadow-md transition-transform group-hover:scale-105"
                />
                <span className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#F6921E] text-xs font-black text-white shadow-sm">
                  {formatNumber(level, locale)}
                </span>
              </Link>

              {/* Interactive 3D Sculta Bibo */}
              <div
                onClick={() => play("chirp")}
                className="hidden cursor-grab sm:block"
                title="3D Bibo"
              >
                <Bibo3DScene mood="hero" className="h-24 w-24" />
              </div>

              {/* Greeting + Animated Rainbow Progress Bar */}
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-black tracking-tight text-[#1B1F3B] sm:text-2xl">
                  {t("greeting", { name: studentName })} 👋
                </h1>
                <p className="mt-0.5 text-xs font-bold text-[#525B7A] sm:text-sm">
                  {t("worldProgress", {
                    percent: formatNumber(overallPercent, locale),
                    completed: formatNumber(completedMissionsAll, locale),
                    total: formatNumber(totalMissionsAll, locale),
                  })}
                </p>

                <div className="mt-3 max-w-sm">
                  <div className="flex items-center justify-between text-[11px] font-extrabold">
                    <span className="inline-flex items-center gap-1 text-[#7C2A90]">
                      <Sparkles aria-hidden className="size-3.5 text-[#F6921E]" />
                      {t("levelHeading", { level: formatNumber(level, locale) })}
                    </span>
                    <span className="text-[#525B7A]">
                      {t("xpToNext", {
                        current: formatNumber(xp, locale),
                        next: formatNumber(nextLevelXp, locale),
                      })}
                    </span>
                  </div>
                  <div className="mt-1 h-3.5 w-full overflow-hidden rounded-full border border-[#DCE7F7] bg-[#E8F0FC] p-0.5">
                    <div
                      className="cj-rainbow-bar h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(8, levelPercent)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Big Chunky 3D Play + Customize CTAs */}
            <div className="flex flex-row gap-2.5 sm:min-w-[195px] sm:flex-col">
              {nextMission ? (
                <Link
                  href={`/student/missions/${nextMission.id}`}
                  onClick={() => play("unlock")}
                  className="game-btn-3d game-btn-pink flex-1 px-4 py-3 text-xs sm:text-sm"
                >
                  <Play aria-hidden className="size-4 fill-current" />
                  <span className="truncate">{t("continueButton")}</span>
                  <ArrowRight aria-hidden className="size-4 shrink-0" />
                </Link>
              ) : null}
              <Link
                href="/student/avatar"
                onClick={() => play("click")}
                className="game-btn-3d game-btn-gold flex-1 px-4 py-2.5 text-xs"
              >
                <Palette aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{t("customizeAvatar")}</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Right: Side Active Mission & Badge Radar Card */}
        <aside className="game-card-3d flex flex-col justify-between gap-3 rounded-3xl bg-gradient-to-br from-[#FAF5FF] via-white to-[#FFF8E6] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[10px] font-black tracking-wider text-[#7C2A90] uppercase">
                <Rocket aria-hidden className="size-3.5 text-[#EC1D5A]" />
                {t("continueEyebrow")}
              </p>
              {nextMission ? (
                <>
                  <p className="mt-1 truncate text-sm font-black text-[#1B1F3B]">
                    {t("chapterTitle", {
                      number: formatNumber(nextMission.position, locale),
                      title: nextMission.title,
                    })}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#FBB03B] bg-[#FFF8E2] px-2.5 py-0.5 text-[11px] font-black text-[#8A4B00]">
                    <Sparkles aria-hidden className="size-3 text-[#F6921E]" />+
                    {formatNumber(nextMission.xpReward, locale)} XP
                  </span>
                </>
              ) : (
                <p className="mt-1 text-xs font-bold text-[#525B7A]">{t("subtitle")}</p>
              )}
            </div>
            <SpriteStackCanvas preset={nextMission ? "robot" : "trophy"} size={62} />
          </div>

          <button
            type="button"
            onClick={() => {
              play("fanfare");
              setConfettiCount((c) => c + 1);
            }}
            className="flex items-center justify-between rounded-2xl border-2 border-[#FBB03B]/55 bg-[#FFF9E6] px-3.5 py-2 text-left transition hover:border-[#F6921E] active:scale-[0.98]"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#8A4B00]">
              <Award aria-hidden className="size-4 text-[#F6921E]" />
              {t("badgesHeading", { count: formatNumber(badges.length, locale) })}
            </span>
            <span className="text-base" aria-hidden>
              🏆
            </span>
          </button>
        </aside>
      </section>

      {/* =====================================================================
          2. CENTER STAGE: LIVING INTERACTIVE CLOUD-ISLAND & 3D GAME WORLD
         ===================================================================== */}
      {regions.length === 0 ? (
        <section className="game-card-3d rounded-3xl p-10 text-center">
          <Compass aria-hidden className="mx-auto size-14 text-[#009B85]" />
          <h2 className="mt-3 text-xl font-black text-[#1B1F3B]">{t("emptyTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm font-medium text-[#525B7A]">
            {t("emptySubtitle")}
          </p>
        </section>
      ) : activeRegion ? (
        <section
          aria-label={t("regionsHeading")}
          className="relative overflow-hidden rounded-[2rem] border-2 border-[#CFE3FA] bg-gradient-to-b from-[#E5F3FF] via-[#F2F8FF] to-[#FFFDF8] shadow-[0_10px_0_#D5E2F5,0_20px_40px_-14px_rgba(27,31,59,0.16)]"
        >
          {/* Decorative Ambient Sky Sparkles inside World Stage */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute top-16 left-[10%] text-lg text-[#FBB03B] opacity-75">✦</span>
            <span className="absolute top-24 right-[14%] text-base text-[#EC1D5A] opacity-65">✦</span>
            <span className="absolute bottom-28 left-[24%] text-sm text-[#009B85] opacity-60">✦</span>
            <span className="absolute right-[28%] bottom-24 text-lg text-[#7C2A90] opacity-55">✦</span>
          </div>

          {/* World Stage Top Bar: Region World Pills + Cloud / 3D Orbit Toggle */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b-2 border-white/70 bg-white/70 px-4 py-3.5 sm:px-6">
            {/* Interactive Region Switcher Pills */}
            <div className="flex flex-wrap items-center gap-2" role="tablist">
              {regions.map((region) => {
                const isSelected = region.courseId === activeRegion.courseId;
                const isCitadel = region.themeKey === "citadel";
                const done = region.stops.filter((s) => s.status === "completed").length;

                return (
                  <button
                    key={region.courseId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectRegion(region)}
                    className={`game-btn-3d px-3.5 py-2 text-xs ${
                      isSelected
                        ? isCitadel
                          ? "game-btn-primary"
                          : "game-btn-emerald"
                        : "border-2 border-[#DCE7F7] bg-white text-[#1B1F3B] shadow-[0_3px_0_#D5E2F5] hover:border-[#009B85]"
                    }`}
                  >
                    <span aria-hidden>{isCitadel ? "⚡" : "🤖"}</span>
                    <span>{region.regionName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        isSelected
                          ? "bg-white/25 text-white"
                          : "bg-[#EEF4FC] text-[#525B7A]"
                      }`}
                    >
                      {formatNumber(done, locale)}/{formatNumber(region.stops.length, locale)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Cloud World vs 3D WebGL Orbit Mode + Full Story Map */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  play("click");
                  setStageMode("cloud");
                }}
                aria-pressed={stageMode === "cloud"}
                className={
                  stageMode === "cloud"
                    ? "game-btn-3d game-btn-cyan px-3.5 py-1.5 text-xs"
                    : "inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DCE7F7] bg-white px-3 py-1.5 text-xs font-extrabold text-[#525B7A] hover:border-[#0284C7]"
                }
              >
                <Cloud aria-hidden className="size-3.5" />
                {t("cloudWorldMode")}
              </button>
              <button
                type="button"
                onClick={() => {
                  play("click");
                  setStageMode("3d");
                }}
                aria-pressed={stageMode === "3d"}
                className={
                  stageMode === "3d"
                    ? "game-btn-3d game-btn-pink px-3.5 py-1.5 text-xs"
                    : "inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DCE7F7] bg-white px-3 py-1.5 text-xs font-extrabold text-[#525B7A] hover:border-[#EC1D5A]"
                }
              >
                <Box aria-hidden className="size-3.5" />
                {t("orbit3dMode")}
              </button>
              <Link
                href={`/student/courses/${activeRegion.slug}`}
                onClick={() => play("click")}
                className="hidden items-center gap-1 rounded-xl border-2 border-[#DCE7F7] bg-white px-3 py-1.5 text-xs font-extrabold text-[#7C2A90] transition hover:border-[#7C2A90] sm:inline-flex"
              >
                <MapIcon aria-hidden className="size-3.5" />
                {t("openStoryMap")}
              </Link>
            </div>
          </div>

          {/* World Subtitle Strip */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <SpriteStackCanvas
                preset={activeRegion.themeKey === "citadel" ? "microchip" : "gear"}
                size={46}
              />
              <div>
                <h2 className="text-lg font-black tracking-tight text-[#1B1F3B] sm:text-xl">
                  {activeRegion.title}
                </h2>
                <p className="text-xs font-bold text-[#009B85]">
                  {t("progressLabel", {
                    completed: formatNumber(
                      activeStops.filter((s) => s.status === "completed").length,
                      locale,
                    ),
                    total: formatNumber(activeStops.length, locale),
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* STAGE CANVAS: 3D WebGL Orbit OR Panoramic Interactive Cloud Islands */}
          <div className="relative z-10 px-3 pt-2 pb-5 sm:px-6">
            {stageMode === "3d" ? (
              <div className="mt-2">
                <LevelFlowchart3D stops={activeStops} />
              </div>
            ) : activeStops.length === 0 ? (
              <div className="rounded-2xl bg-white/75 p-10 text-center">
                <RobotMascot mood="thinking" size="md" className="mx-auto" />
                <p className="mt-3 text-base font-black text-[#1B1F3B]">{tMap("emptyTitle")}</p>
                <p className="mt-1 text-xs font-medium text-[#525B7A]">{tMap("emptySubtitle")}</p>
              </div>
            ) : (
              <>
                {/* Swipeable Floating Cloud-Island Quest Path */}
                <div
                  role="region"
                  aria-label={activeRegion.title}
                  className="overflow-x-auto pb-4 pt-6 [scroll-snap-type:x_mandatory]"
                >
                  <div className="relative mx-auto flex min-w-max items-start justify-center gap-4 px-6 pb-4 sm:gap-8 sm:px-10">
                    {activeStops.map((stop, idx) => {
                      const isCompleted = stop.status === "completed";
                      const isAvailable = stop.status === "available";
                      const isLocked = stop.status === "locked";
                      const isSelected = selectedStop?.id === stop.id;
                      const isShaking = shakingId === stop.id;
                      const yOffset = ISLAND_Y_OFFSETS[idx % ISLAND_Y_OFFSETS.length];
                      const nextOffset =
                        ISLAND_Y_OFFSETS[(idx + 1) % ISLAND_Y_OFFSETS.length];
                      const nextStop = activeStops[idx + 1];

                      return (
                        <div
                          key={stop.id}
                          className="relative flex items-start [scroll-snap-align:center]"
                          style={{ paddingTop: `${yOffset}px` }}
                        >
                          {/* Interactive Cloud Island Pedestal Button */}
                          <motion.button
                            type="button"
                            onClick={() => handleIslandClick(stop)}
                            whileHover={reducedMotion ? undefined : { y: -6, scale: 1.04 }}
                            whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                            animate={
                              isShaking && !reducedMotion
                                ? { x: [0, -7, 7, -5, 5, 0] }
                                : { x: 0 }
                            }
                            transition={{ duration: 0.35 }}
                            className={`group relative z-10 flex w-40 flex-col items-center rounded-3xl px-2 py-2 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7C2A90] sm:w-44 ${
                              isLocked ? "cursor-not-allowed" : "cursor-pointer"
                            }`}
                          >
                            {/* Top Floating Marker above Pedestal */}
                            <div className="relative flex h-24 w-full flex-col items-center justify-end">
                              {isAvailable ? (
                                <>
                                  {/* Glowing Lavender Light Beam */}
                                  <span
                                    aria-hidden
                                    className="pointer-events-none absolute bottom-0 h-24 w-24 rounded-t-full opacity-55"
                                    style={{
                                      background:
                                        "linear-gradient(180deg, rgba(236,29,90,0) 0%, rgba(124,42,144,0.28) 100%)",
                                    }}
                                  />
                                  {/* Bouncing START Pill */}
                                  <motion.span
                                    animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
                                    transition={{ duration: 1.5, repeat: Infinity }}
                                    className="relative z-20 mb-1 rounded-full border-2 border-white bg-gradient-to-r from-[#7C2A90] to-[#EC1D5A] px-3 py-0.5 text-[10px] font-black tracking-wider text-white uppercase shadow-md"
                                  >
                                    {tMap("status.available")}
                                  </motion.span>
                                  {/* Bibo standing on the active island! */}
                                  <div className="relative z-10 -mb-3">
                                    <RobotMascot mood="cheering" size="sm" />
                                  </div>
                                </>
                              ) : isCompleted ? (
                                <div className="mb-1 flex flex-col items-center">
                                  <div className="flex items-center gap-0.5 text-[#F6921E]">
                                    <Star aria-hidden className="size-4 fill-[#FBB03B]" />
                                    <Star aria-hidden className="-mt-2 size-5 fill-[#FBB03B]" />
                                    <Star aria-hidden className="size-4 fill-[#FBB03B]" />
                                  </div>
                                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#009B85]/15 px-2 py-0.5 text-[10px] font-black text-[#007A68]">
                                    <Flag aria-hidden className="size-3" />
                                    {tMap("status.completed")}
                                  </span>
                                </div>
                              ) : (
                                <span className="mb-2 inline-flex items-center gap-1 rounded-full border border-[#DCE7F7] bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold text-[#64748B]">
                                  <Lock aria-hidden className="size-3" />
                                  {tMap("status.locked")}
                                </span>
                              )}
                            </div>

                            {/* 3D Disc Pedestal sitting on a Fluffy Cloud Island */}
                            <div className="relative flex flex-col items-center">
                              {/* Selection Halo */}
                              {isSelected ? (
                                <span
                                  aria-hidden
                                  className="pointer-events-none absolute -top-2 z-20 size-[5.5rem] rounded-full border-4 border-[#FBB03B] shadow-[0_0_20px_rgba(251,176,59,0.55)]"
                                />
                              ) : null}

                              {/* Active Pulse Ring */}
                              {isAvailable ? (
                                <span
                                  aria-hidden
                                  className="animate-pulse-ring pointer-events-none absolute -top-1.5 z-10 size-20 rounded-full border-4 border-[#EC1D5A]/60"
                                />
                              ) : null}

                              {/* 3D Pedestal Disc */}
                              <span
                                className={`relative z-20 flex items-center justify-center rounded-full ${
                                  isCompleted
                                    ? "game-node-completed size-[4.5rem] text-white"
                                    : isAvailable
                                      ? "game-node-available size-[4.75rem] text-white"
                                      : "game-node-locked size-16 text-slate-500"
                                }`}
                              >
                                {isCompleted ? (
                                  <Check aria-hidden className="size-8 stroke-[3.5]" />
                                ) : isAvailable ? (
                                  <Play aria-hidden className="ml-1 size-8 fill-current" />
                                ) : (
                                  <Lock aria-hidden className="size-6" />
                                )}
                              </span>

                              {/* Fluffy Cloud Platform directly beneath pedestal */}
                              <div className="-mt-7">
                                <CloudBase isActive={isAvailable} isLocked={isLocked} />
                              </div>
                            </div>

                            {/* Island Chapter Label Plate */}
                            <div
                              className={`-mt-2 w-full rounded-2xl border-2 px-3 py-2 shadow-sm transition-colors ${
                                isSelected
                                  ? "border-[#7C2A90] bg-white"
                                  : "border-[#DCE7F7] bg-white/95 group-hover:border-[#009B85]"
                              }`}
                            >
                              <p className="text-[10px] font-black tracking-wide text-[#009B85] uppercase">
                                {formatNumber(stop.position, locale)}.{" "}
                                <span className="text-[#F6921E]">
                                  +{formatNumber(stop.xpReward, locale)} XP
                                </span>
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-xs font-black leading-snug text-[#1B1F3B]">
                                {stop.title}
                              </p>
                            </div>
                          </motion.button>

                          {/* Curved Bridge / Energy Trail Connecting to Next Cloud Island */}
                          {nextStop ? (
                            <div
                              aria-hidden
                              className="pointer-events-none -mx-4 mt-[7.5rem] hidden h-16 w-16 shrink-0 sm:block"
                              style={{
                                transform: `translateY(${(nextOffset - yOffset) * 0.4}px)`,
                              }}
                            >
                              <svg viewBox="0 0 80 60" className="size-full overflow-visible">
                                <path
                                  d={`M 4 ${30 - (nextOffset - yOffset) * 0.35} Q 40 ${
                                    14 + Math.abs(nextOffset - yOffset) * 0.1
                                  }, 76 ${30 + (nextOffset - yOffset) * 0.35}`}
                                  fill="none"
                                  stroke={
                                    isCompleted
                                      ? "#009B85"
                                      : isAvailable
                                        ? "#7C2A90"
                                        : "#CBD5E1"
                                  }
                                  strokeWidth={isCompleted ? "6" : "4.5"}
                                  strokeLinecap="round"
                                  strokeDasharray={isCompleted ? undefined : "7 7"}
                                />
                                {isCompleted ? (
                                  <path
                                    d={`M 4 ${30 - (nextOffset - yOffset) * 0.35} Q 40 ${
                                      14 + Math.abs(nextOffset - yOffset) * 0.1
                                    }, 76 ${30 + (nextOffset - yOffset) * 0.35}`}
                                    fill="none"
                                    stroke="#FBB03B"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeDasharray="6 10"
                                  />
                                ) : null}
                              </svg>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Island Interactive Launch Dock */}
                <AnimatePresence mode="wait">
                  {selectedStop ? (
                    <motion.div
                      key={selectedStop.id}
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#DCE7F7] bg-white px-4 py-3.5 shadow-md sm:px-5"
                    >
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider text-[#009B85] uppercase">
                          <Sparkles aria-hidden className="size-3.5 text-[#F6921E]" />
                          {tMap("chapterNumber", {
                            number: formatNumber(selectedStop.position, locale),
                          })}{" "}
                          • +{formatNumber(selectedStop.xpReward, locale)} XP
                        </p>
                        <p className="mt-0.5 text-base font-black text-[#1B1F3B]">
                          {selectedStop.title}
                        </p>
                        {selectedStop.status === "locked" ? (
                          <p className="mt-0.5 text-xs font-semibold text-[#525B7A]">
                            {t("lockedIslandTip")}
                          </p>
                        ) : null}
                      </div>

                      {selectedStop.status === "locked" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DCE7F7] bg-[#F1F5F9] px-4 py-2.5 text-xs font-extrabold text-[#525B7A]">
                          <Lock aria-hidden className="size-4" />
                          {tMap("status.locked")}
                        </span>
                      ) : (
                        <Link
                          href={`/student/missions/${selectedStop.id}`}
                          onClick={() => play("unlock")}
                          className={`game-btn-3d px-5 py-2.5 text-xs sm:text-sm ${
                            selectedStop.status === "completed"
                              ? "game-btn-emerald"
                              : "game-btn-pink"
                          }`}
                        >
                          {selectedStop.status === "completed" ? (
                            <Check aria-hidden className="size-4 stroke-[3]" />
                          ) : (
                            <Play aria-hidden className="size-4 fill-current" />
                          )}
                          {t("playMission")}
                          <ArrowRight aria-hidden className="size-4" />
                        </Link>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </>
            )}
          </div>
        </section>
      ) : null}

      {/* =====================================================================
          3. INTERACTIVE TROPHY & BADGE VAULT
         ===================================================================== */}
      <ScrollStage>
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SpriteStackCanvas preset="trophy" size={48} />
              <h2 className="flex items-center gap-2 text-xl font-black tracking-tight text-[#1B1F3B]">
                <Award aria-hidden className="size-5 text-[#F6921E]" />
                {t("badgesHeading", { count: formatNumber(badges.length, locale) })}
              </h2>
            </div>
            {badges.length > 0 ? (
              <p className="text-xs font-bold text-[#7C2A90]">{t("clickBadgeHint")}</p>
            ) : null}
          </div>

          {badges.length === 0 ? (
            <div className="game-card-3d rounded-2xl p-5 text-xs font-semibold text-[#525B7A]">
              {t("noBadgesYet")}
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {badges.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => {
                      play("fanfare");
                      setConfettiCount((c) => c + 1);
                    }}
                    className="game-card-3d flex w-full items-start gap-3.5 rounded-2xl border-[#FBB03B]/55 p-4 text-left transition hover:-translate-y-1 hover:border-[#F6921E] active:translate-y-0"
                  >
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FBB03B] bg-gradient-to-b from-[#FFF9E2] to-[#FFE8A3] shadow-xs"
                    >
                      <Star className="size-6 fill-[#F6921E] text-[#F6921E]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#1B1F3B]">{b.title}</p>
                      <p className="mt-0.5 text-xs font-medium text-[#525B7A]">
                        {b.description}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </ScrollStage>
    </div>
  );
}

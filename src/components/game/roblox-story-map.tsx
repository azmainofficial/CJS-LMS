"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Flag,
  Lock,
  Play,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";
import type { WorldDioramaStop } from "@/components/game/world-diorama-3d";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import type { AvatarConfig } from "@/lib/validation/avatar";

interface RobloxStoryMapProps {
  regionName: string;
  courseTitle: string;
  themeKey: string;
  stops: WorldDioramaStop[];
  selectedStopId: string | null;
  studentAvatar?: AvatarConfig | null;
  onSelectStop: (stop: WorldDioramaStop) => void;
  onLaunchMission: (stop: WorldDioramaStop) => void;
}

const BOARD_W = 920;
const STEP_Y = 260;
const TOP_Y = 140;

const ISLAND_SPRITES = [
  "/story-map/island-workshop.webp",
  "/story-map/island-switch.webp",
  "/story-map/island-citadel.webp",
] as const;

const TILE_PALETTE = [
  { topA: "#A7FAD0", topB: "#4CE09B", sideL: "#2DC47E", sideR: "#1FA667" }, // Mint Emerald
  { topA: "#A6E6FF", topB: "#48BAFF", sideL: "#1E9CF0", sideR: "#1082D4" }, // Sky Blue
  { topA: "#DDC4FF", topB: "#A97AF8", sideL: "#8753E0", sideR: "#6E3BC7" }, // Soft Lavender
  { topA: "#FFBCD9", topB: "#FF74AB", sideL: "#E64C88", sideR: "#C93872" }, // Pastel Berry
  { topA: "#FFF0A8", topB: "#FFC94A", sideL: "#E8A520", sideR: "#CC8A10" }, // Sunny Gold
] as const;

/**
 * Glossy 3D-Shaded Isometric Stepping Tile with soft shadow & beveled glossy top.
 */
function GlossyIsoTile({
  id,
  x,
  y,
  topA,
  topB,
  sideL,
  sideR,
  symbol,
}: {
  id: string;
  x: number;
  y: number;
  topA: string;
  topB: string;
  sideL: string;
  sideR: string;
  symbol?: "arrow" | "check";
}) {
  const w = 23;
  const h = 13.5;
  const d = 9;
  const gradId = `tileGrad-${id}`;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={topA} />
          <stop offset="100%" stopColor={topB} />
        </linearGradient>
      </defs>
      {/* Soft ambient drop shadow */}
      <ellipse cx="0" cy={h + d + 2} rx={w * 0.92} ry={h * 0.62} fill="#0F3B6E" opacity="0.14" />
      {/* Extruded 3D left & right beveled walls */}
      <path
        d={`M ${-w},0 L 0,${h} L 0,${h + d} L ${-w},${d} Z`}
        fill={sideL}
        stroke={sideL}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d={`M ${w},0 L 0,${h} L 0,${h + d} L ${w},${d} Z`}
        fill={sideR}
        stroke={sideR}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Glossy top isometric cushion */}
      <path
        d={`M 0,${-h} L ${w},0 L 0,${h} L ${-w},0 Z`}
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Soft specular glass sheen across upper half */}
      <path
        d={`M 0,${-h + 3} L ${w - 6},-1 L 0,2 L ${-(w - 6)},-1 Z`}
        fill="#FFFFFF"
        opacity="0.38"
      />
      {symbol === "check" ? (
        <path
          d="M-6 0 L-1.5 4.2 L7.2 -4.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : symbol === "arrow" ? (
        <path
          d="M-6.5 0 H6.5 M2 -4.2 L6.8 0 L2 4.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </g>
  );
}

/**
 * Pillowy 3D-shaded volumetric sky cloud SVG with sunlit top & cool sky-blue underside.
 */
function VolumetricCloud({ className = "", uid }: { className?: string; uid: string }) {
  return (
    <svg viewBox="0 0 200 95" aria-hidden className={className}>
      <defs>
        <linearGradient id={`cloudGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F5FAFF" />
          <stop offset="100%" stopColor="#CBE5FB" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="82" rx="68" ry="8" fill="#1E6091" opacity="0.09" />
      <path
        d="M32 74 H164 C179 74 189 63 189 51 C189 40 178 32 164 34 C158 18 143 10 126 14 C115 3 93 3 82 16 C68 12 52 20 48 34 C29 32 14 44 14 57 C14 67 22 74 32 74 Z"
        fill={`url(#cloudGrad-${uid})`}
      />
      {/* Sunlit top pillow specular highlights */}
      <ellipse cx="102" cy="24" rx="22" ry="9" fill="#FFFFFF" opacity="0.85" />
      <ellipse cx="144" cy="36" rx="16" ry="7" fill="#FFFFFF" opacity="0.7" />
      <ellipse cx="64" cy="39" rx="16" ry="7" fill="#FFFFFF" opacity="0.7" />
    </svg>
  );
}

/**
 * Realistic 3D-Sprite Isometric Sky-Board Story Map!
 * Uses real Pixar/Blender-rendered transparent WebP diorama sprites (`public/story-map/`):
 * - Wind-up Robot Workshop Island, Giant Rainbow Spring Switch Island, Sensor Citadel Island,
 *   Metallic 3D Gear Tiles, Carved Wooden Signposts, and Golden Trophy Bot
 * - Glossy gradient isometric stepping tiles with generous clearance around chapter medallions
 * - Pillowy volumetric sky clouds, golden-rimmed frosted progress card, & peeking Bibo active card
 */
export function RobloxStoryMap({
  regionName,
  courseTitle,
  stops,
  selectedStopId,
  onSelectStop,
  onLaunchMission,
}: RobloxStoryMapProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentDashboard");
  const tMap = useTranslations("StoryMap");
  const { play } = useGameSound();
  const reducedMotion = useReducedMotion();

  const [shakingId, setShakingId] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  if (stops.length === 0) {
    return (
      <div className="rbx-panel mx-auto max-w-xl rounded-3xl p-10 text-center">
        <RobotMascot mood="thinking" size="md" className="mx-auto" />
        <p className="mt-3 text-xl font-black text-[#0F274A]">{tMap("emptyTitle")}</p>
        <p className="mt-1 text-sm font-semibold text-[#475569]">{tMap("emptySubtitle")}</p>
      </div>
    );
  }

  const completedCount = stops.filter((s) => s.status === "completed").length;
  const progressPct = Math.round((completedCount / stops.length) * 100);

  // Clean alternating isometric chapter positions across the 920px logical board
  const nodePositions = stops.map((_, idx) => {
    const x = idx % 2 === 0 ? 440 : 585;
    const y = TOP_Y + idx * STEP_Y;
    return { x, y };
  });

  const finishPos = { x: 460, y: TOP_Y + stops.length * STEP_Y + 30 };
  const boardHeight = finishPos.y + 155;

  // Compute glossy rainbow tiles + 3D metallic gear props (strictly padded clear of medallions!)
  const tileItems: {
    key: string;
    x: number;
    y: number;
    topA: string;
    topB: string;
    sideL: string;
    sideR: string;
    symbol?: "arrow" | "check";
  }[] = [];

  const gearProps: { key: string; x: number; y: number }[] = [];

  // Scenic left rainbow approach curve leading toward Chapter 1
  const firstNode = nodePositions[0];
  const approachTrack = [
    { x: firstNode.x - 195, y: firstNode.y + 62 },
    { x: firstNode.x - 242, y: firstNode.y + 92, isGear: true },
    { x: firstNode.x - 288, y: firstNode.y + 124 },
    { x: firstNode.x - 322, y: firstNode.y + 160 },
    { x: firstNode.x - 278, y: firstNode.y + 194 },
    { x: firstNode.x - 232, y: firstNode.y + 226 },
    { x: firstNode.x - 186, y: firstNode.y + 258, isGear: true },
    { x: firstNode.x - 232, y: firstNode.y + 292 },
    { x: firstNode.x - 186, y: firstNode.y + 326 },
  ];

  approachTrack.forEach((pt, i) => {
    if (pt.isGear) {
      gearProps.push({ key: `gear-app-${i}`, x: pt.x, y: pt.y });
    } else {
      const pal = TILE_PALETTE[i % TILE_PALETTE.length];
      tileItems.push({
        key: `app-${i}`,
        x: pt.x,
        y: pt.y,
        ...pal,
      });
    }
  });

  // Main connecting isometric tiles between Chapter i → Chapter i+1 → Finish!
  // Clamped to u ∈ [0.27, 0.72] so tiles NEVER collide behind START NOW ↓ or chapter medallions!
  for (let i = 0; i < stops.length; i += 1) {
    const a = nodePositions[i];
    const b = i === stops.length - 1 ? finishPos : nodePositions[i + 1];
    const isCleared = stops[i].status === "completed";
    const isActive = stops[i].status === "available";
    const uSteps = [0.28, 0.43, 0.58, 0.72] as const;

    uSteps.forEach((u, idxStep) => {
      const bow = i % 2 === 0 ? 18 : -18;
      const x = a.x + (b.x - a.x) * u + Math.sin(u * Math.PI) * bow;
      const y = a.y + (b.y - a.y) * u;

      if (isCleared) {
        const pal = TILE_PALETTE[(i * 3 + idxStep) % TILE_PALETTE.length];
        tileItems.push({
          key: `seg-${i}-${idxStep}`,
          x,
          y,
          ...pal,
          symbol: idxStep === 0 ? "check" : undefined,
        });
      } else if (isActive) {
        const isFirst = idxStep === 0;
        tileItems.push({
          key: `seg-${i}-${idxStep}`,
          x,
          y,
          topA: isFirst ? "#8BF5BE" : "#8EDBFF",
          topB: isFirst ? "#2DD487" : "#2BA6F7",
          sideL: isFirst ? "#1AB56E" : "#1185DA",
          sideR: isFirst ? "#129457" : "#0A6CB8",
          symbol: "arrow",
        });
      } else {
        tileItems.push({
          key: `seg-${i}-${idxStep}`,
          x,
          y,
          topA: "#F5FAFF",
          topB: "#DCEEFF",
          sideL: "#BFD9F2",
          sideR: "#A6C6E6",
        });
      }
    });
  }

  function handlePadClick(stop: WorldDioramaStop) {
    onSelectStop(stop);
    if (stop.status === "locked") {
      play("wrong");
      setShakingId(stop.id);
      window.setTimeout(() => setShakingId((cur) => (cur === stop.id ? null : cur)), 420);
      return;
    }
    play("unlock");
    onLaunchMission(stop);
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* 1. GOLDEN-RIMMED FROSTED LIQUID-GLASS TOP PROGRESS CARD */}
      <div className="rbx-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl border-[2px] border-[#F5D68E]/90 px-5 py-3.5">
        <div className="flex items-center gap-3.5">
          <Image
            src="/story-map/trophy-bot.webp"
            alt={courseTitle}
            width={52}
            height={52}
            className="h-12 w-12 shrink-0 object-contain drop-shadow-sm"
          />
          <div>
            <span className="inline-block rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[#274F80] uppercase shadow-xs">
              {regionName}
            </span>
            <h2 className="mt-0.5 text-lg font-black text-[#0F274A] sm:text-xl">
              {courseTitle}
            </h2>
          </div>
        </div>

        <div className="min-w-[210px] flex-1 sm:max-w-sm">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <span className="text-[#1E3B63]">
              {t("progressLabel", {
                completed: formatNumber(completedCount, locale),
                total: formatNumber(stops.length, locale),
              })}
            </span>
            <span className="rounded-full border border-[#F5D68E] bg-[#FFF8DB] px-2.5 py-0.5 text-[11px] font-black text-[#B45309] shadow-xs">
              {formatNumber(progressPct, locale)}%
            </span>
          </div>
          <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-white/75 p-0.5 shadow-inner">
            <div
              className="rbx-xp-fill h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. DREAMY TRANSLUCENT FROSTED SKY-BOARD CANVAS */}
      <div
        className="relative overflow-hidden rounded-[2.2rem] border-[2px] border-white/85 bg-gradient-to-b from-white/25 via-white/38 to-white/62 shadow-[0_20px_48px_-14px_rgba(10,62,128,0.22),inset_0_2px_2px_rgba(255,255,255,0.85)] backdrop-blur-md"
        style={{ minHeight: boardHeight }}
      >
        {/* Pillowy Volumetric 3D-Shaded Sky Clouds */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div
            animate={reducedMotion ? undefined : { x: [0, 18, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-6 left-4 w-36 opacity-95 sm:w-44"
          >
            <VolumetricCloud uid="tl" />
          </motion.div>

          <motion.div
            animate={reducedMotion ? undefined : { x: [0, -20, 0] }}
            transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-36 right-4 w-40 opacity-95 sm:w-48"
          >
            <VolumetricCloud uid="mr" />
          </motion.div>

          <div className="absolute bottom-24 left-8 w-44 opacity-90">
            <VolumetricCloud uid="bl" />
          </div>

          <span className="absolute top-20 left-[22%] text-lg text-[#FFD43B]">✦</span>
          <span className="absolute top-28 right-[26%] text-base text-[#00A2FF]">✦</span>
          <span className="absolute bottom-36 left-[18%] text-lg text-[#00A2FF]">✦</span>
          <span className="absolute right-[18%] bottom-28 text-lg text-[#FFD43B]">✦</span>
        </div>

        {/* SVG Layer: Glossy Gradient Isometric 3D Stepping Tiles */}
        <svg
          aria-hidden
          viewBox={`0 0 ${BOARD_W} ${boardHeight}`}
          preserveAspectRatio="xMidYMin slice"
          className="pointer-events-none absolute inset-0 hidden size-full md:block"
        >
          {tileItems.map((tile) => (
            <GlossyIsoTile
              key={tile.key}
              id={tile.key}
              x={tile.x}
              y={tile.y}
              topA={tile.topA}
              topB={tile.topB}
              sideL={tile.sideL}
              sideR={tile.sideR}
              symbol={tile.symbol}
            />
          ))}
        </svg>

        {/* 3D Rendered Props Layer (Realistic Wooden Signpost + 3D Metallic Gears!) */}
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
          {/* Carved 3D Wooden Signpost */}
          <div
            style={{
              position: "absolute",
              left: `${((firstNode.x - 270) / BOARD_W) * 100}%`,
              top: `${firstNode.y + 42}px`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <Image
              src="/story-map/signpost.webp"
              alt=""
              width={56}
              height={76}
              className="h-16 w-auto object-contain drop-shadow-[0_8px_10px_rgba(15,45,88,0.22)]"
            />
          </div>

          {/* 3D Metallic Steampunk Gears nestled into the stepping path */}
          {gearProps.map((g) => (
            <div
              key={g.key}
              style={{
                position: "absolute",
                left: `${(g.x / BOARD_W) * 100}%`,
                top: `${g.y}px`,
                transform: "translate(-50%, -50%)",
              }}
            >
              <Image
                src="/story-map/gear-tile.webp"
                alt=""
                width={58}
                height={48}
                className="h-11 w-auto object-contain drop-shadow-[0_8px_10px_rgba(15,45,88,0.2)]"
              />
            </div>
          ))}
        </div>

        {/* Interactive Stage Medallions + 3D Rendered Pixar Islands + Frosted Mission Cards */}
        <ol
          className="relative z-10 hidden md:block"
          style={{ height: boardHeight }}
        >
          {stops.map((stop, idx) => {
            const pos = nodePositions[idx];
            const isCompleted = stop.status === "completed";
            const isAvailable = stop.status === "available";
            const isLocked = stop.status === "locked";
            const isSelected = selectedStopId === stop.id;
            const isShaking = shakingId === stop.id;
            const isEven = idx % 2 === 0;
            const islandSrc = ISLAND_SPRITES[idx % ISLAND_SPRITES.length];

            return (
              <li
                key={stop.id}
                id={`story-stage-${stop.id}`}
                style={{
                  position: "absolute",
                  left: `${(pos.x / BOARD_W) * 100}%`,
                  top: `${pos.y}px`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <div className="relative flex items-center justify-center">
                  {/* REALISTIC PIXAR-RENDERED 3D MINI-ISLAND SPRITE */}
                  <motion.div
                    animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
                    transition={{
                      duration: 3.4 + (idx % 3) * 0.5,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                      isEven ? "right-[calc(100%-6px)]" : "left-[calc(100%-6px)]"
                    }`}
                  >
                    <Image
                      src={islandSrc}
                      alt=""
                      width={210}
                      height={210}
                      priority={idx < 2}
                      className="h-44 w-44 max-w-none object-contain drop-shadow-[0_16px_22px_rgba(10,55,115,0.22)] lg:h-48 lg:w-48"
                    />
                  </motion.div>

                  {/* 3 Curved Golden Stars Arc above Completed Medallion */}
                  {isCompleted ? (
                    <div className="pointer-events-none absolute -top-10 z-20 flex items-end gap-1 text-[#FFC400]">
                      <Star aria-hidden className="size-4 -rotate-12 fill-[#FFD43B] drop-shadow-sm" />
                      <Star aria-hidden className="mb-1.5 size-6 fill-[#FFD43B] drop-shadow-sm" />
                      <Star aria-hidden className="size-4 rotate-12 fill-[#FFD43B] drop-shadow-sm" />
                    </div>
                  ) : null}

                  {/* Floating Coral-Gold START NOW ↓ Pill above Active Medallion */}
                  {isAvailable ? (
                    <motion.span
                      animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="pointer-events-none absolute -top-12 z-30 whitespace-nowrap rounded-full border-2 border-white bg-gradient-to-r from-[#FF5C7A] to-[#FFB340] px-3.5 py-0.5 text-[11px] font-black tracking-wider text-white uppercase shadow-md"
                    >
                      {tMap("status.available")} ↓
                    </motion.span>
                  ) : null}

                  {/* BIG GLOSSY CIRCULAR 3D CHAPTER MEDALLION */}
                  <motion.button
                    type="button"
                    onClick={() => handlePadClick(stop)}
                    whileHover={reducedMotion ? undefined : { scale: 1.07, y: -3 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.95, y: 2 }}
                    animate={
                      isShaking && !reducedMotion
                        ? { x: [0, -8, 8, -5, 5, 0] }
                        : { x: 0 }
                    }
                    transition={{ duration: 0.34 }}
                    className={`relative z-20 flex size-24 flex-col items-center justify-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00A2FF] ${
                      isCompleted
                        ? "rbx-btn-play border-[3px] border-[#B4FDE0]"
                        : isAvailable
                          ? "rbx-btn-blue border-[3px] border-[#CBEFFF] ring-[5px] ring-[#FFD43B]/85 ring-offset-2 ring-offset-white/60"
                          : "cursor-not-allowed border-[3px] border-white bg-white/85 text-[#64748B] shadow-md"
                    } ${isSelected && !isAvailable ? "ring-4 ring-[#FFD43B]" : ""}`}
                  >
                    {isAvailable ? (
                      <span
                        aria-hidden
                        className="animate-pulse-ring pointer-events-none absolute -inset-3 rounded-full border-4 border-[#FFD43B]/65"
                      />
                    ) : null}
                    {isCompleted ? (
                      <Check aria-hidden className="size-8 stroke-[3.5]" />
                    ) : isAvailable ? (
                      <Play aria-hidden className="ml-1 size-8 fill-current" />
                    ) : (
                      <Lock aria-hidden className="size-6 text-[#F59E0B]" />
                    )}
                    <span className="mt-0.5 text-[10px] font-black tracking-wider uppercase">
                      {tMap("chapterNumber", {
                        number: formatNumber(stop.position, locale),
                      })}
                    </span>
                  </motion.button>

                  {/* DREAMY FROSTED LIQUID-GLASS MISSION CARD RIGHT BESIDE MEDALLION */}
                  <div
                    className={`rbx-callout absolute top-1/2 z-20 w-[238px] -translate-y-1/2 rounded-3xl p-4 text-left ${
                      isEven ? "left-[calc(100%+20px)]" : "right-[calc(100%+20px)]"
                    }`}
                  >
                    {/* Cute Bibo Peeking Over the Top-Right Corner of the Active Card */}
                    {isAvailable ? (
                      <div className="pointer-events-none absolute -top-7 right-3 z-30">
                        <RobotMascot mood="cheering" size="sm" />
                      </div>
                    ) : null}

                    {/* Floating Green Victory Flag beside Completed Card */}
                    {isCompleted ? (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute -top-3 -right-3 flex size-8 rotate-12 items-center justify-center rounded-xl bg-[#10C874] text-white shadow-md"
                      >
                        <Flag className="size-4 fill-white" />
                      </span>
                    ) : null}

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7D6] px-2.5 py-0.5 text-[10px] font-black text-[#B45309]">
                        <Sparkles aria-hidden className="size-3 text-[#F59E0B]" />+
                        {formatNumber(stop.xpReward, locale)} XP
                      </span>
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#008A55]">
                          <Flag aria-hidden className="size-3" />
                          {tMap("status.completed")}
                        </span>
                      ) : null}
                    </div>

                    <h3 className="mt-2 line-clamp-2 text-sm font-black leading-snug text-[#0F274A]">
                      {stop.title}
                    </h3>

                    <div className="mt-3">
                      {isLocked ? (
                        <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-white/90 bg-white/70 py-2 text-xs font-black text-[#64748B]">
                          <Lock aria-hidden className="size-3.5 text-[#F59E0B]" />
                          {tMap("status.locked")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePadClick(stop)}
                          className="rbx-btn-play inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-black tracking-wide uppercase"
                        >
                          <Play aria-hidden className="size-3.5 fill-current" />
                          {t("playMission")}
                          <ArrowRight aria-hidden className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}

          {/* FINISH-LINE GOLDEN ROBOT TROPHY CELEBRATION GATE */}
          <li
            style={{
              position: "absolute",
              left: "50%",
              top: `${finishPos.y}px`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <button
              type="button"
              onClick={() => {
                play("fanfare");
                setConfettiTrigger((c) => c + 1);
              }}
              className="rbx-panel flex flex-col items-center rounded-3xl border-[#F5D68E] px-7 py-3.5 text-center transition hover:scale-105 active:scale-95"
            >
              <Image
                src="/story-map/trophy-bot.webp"
                alt=""
                width={96}
                height={96}
                className="-mt-8 h-24 w-24 object-contain drop-shadow-[0_12px_16px_rgba(180,83,9,0.28)]"
              />
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-black text-[#B45309] uppercase">
                <Trophy aria-hidden className="size-4 text-[#F59E0B]" />
                {t("progressLabel", {
                  completed: formatNumber(completedCount, locale),
                  total: formatNumber(stops.length, locale),
                })}
              </p>
            </button>
          </li>
        </ol>

        {/* Clean Responsive Mobile Board Stack (< md) with 3D Island Thumbnails */}
        <ol className="relative z-10 space-y-4 p-4 md:hidden">
          {stops.map((stop, idx) => {
            const isCompleted = stop.status === "completed";
            const isAvailable = stop.status === "available";
            const isLocked = stop.status === "locked";
            const islandSrc = ISLAND_SPRITES[idx % ISLAND_SPRITES.length];

            return (
              <li
                key={`mob-${stop.id}`}
                className="rbx-callout flex items-center gap-3 rounded-3xl p-3.5"
              >
                <div className="relative shrink-0">
                  <Image
                    src={islandSrc}
                    alt=""
                    width={76}
                    height={76}
                    className="h-18 w-18 object-contain drop-shadow-sm"
                  />
                  <span
                    className={`absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-2 border-white text-white shadow-xs ${
                      isCompleted
                        ? "bg-[#10C874]"
                        : isAvailable
                          ? "bg-[#00A2FF]"
                          : "bg-[#CBD5E1] text-[#64748B]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check aria-hidden className="size-3.5 stroke-[3.5]" />
                    ) : isAvailable ? (
                      <Play aria-hidden className="ml-0.5 size-3.5 fill-current" />
                    ) : (
                      <Lock aria-hidden className="size-3.5" />
                    )}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-[#0077CC] uppercase">
                      {tMap("chapterNumber", {
                        number: formatNumber(stop.position, locale),
                      })}
                    </span>
                    <span className="rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-black text-[#B45309]">
                      +{formatNumber(stop.xpReward, locale)} XP
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-black text-[#0F274A]">
                    {stop.title}
                  </p>
                  {!isLocked ? (
                    <button
                      type="button"
                      onClick={() => handlePadClick(stop)}
                      className="rbx-btn-play mt-2 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-black uppercase"
                    >
                      <Play aria-hidden className="size-3 fill-current" />
                      {t("playMission")}
                    </button>
                  ) : (
                    <span className="mt-1 inline-block text-xs font-bold text-[#64748B]">
                      {tMap("status.locked")}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

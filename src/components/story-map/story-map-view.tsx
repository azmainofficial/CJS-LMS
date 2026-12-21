"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { Box, Check, List, Lock, Map as MapIcon, Play, Sparkles, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";

const LevelFlowchart3D = dynamic(
  () =>
    import("@/components/story-map/level-flowchart-3d").then((m) => m.LevelFlowchart3D),
  {
    ssr: false,
    loading: () => (
      <div className="game-card-3d flex h-[360px] items-center justify-center rounded-3xl sm:h-[430px]">
        <RobotMascot mood="happy" size="md" />
      </div>
    ),
  },
);

export interface StoryMapStop {
  id: string;
  position: number;
  title: string;
  xpReward: number;
  status: "locked" | "available" | "completed";
}

interface StoryMapViewProps {
  stops: StoryMapStop[];
}

// Winding game-board horizontal offsets (in % of path width)
const X_POSITIONS = [50, 72, 50, 28] as const;
const STEP_HEIGHT = 172;
const TOP_PAD = 76;

export function StoryMapView({ stops }: StoryMapViewProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StoryMap");
  const { play } = useGameSound();
  const [view, setView] = useState<"3d" | "map" | "list">("3d");

  if (stops.length === 0) {
    return (
      <div className="game-card-3d rounded-3xl p-8 text-center">
        <RobotMascot mood="thinking" size="md" className="mx-auto" />
        <p className="mt-3 text-lg font-black text-[#1B1F3B]">{t("emptyTitle")}</p>
        <p className="mt-1 text-sm text-[#525B7A]">{t("emptySubtitle")}</p>
      </div>
    );
  }

  const totalHeight = TOP_PAD * 2 + Math.max(0, stops.length - 1) * STEP_HEIGHT + 70;

  return (
    <div className="space-y-6">
      {/* 3D Game Mode Toggle */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            play("click");
            setView("3d");
          }}
          aria-pressed={view === "3d"}
          className={
            view === "3d"
              ? "game-btn-3d game-btn-emerald px-4 py-2 text-xs"
              : "rounded-xl border-2 border-[#DCE7F7] bg-white px-4 py-2 text-xs font-bold text-[#525B7A] hover:border-[#009B85]"
          }
        >
          <Box aria-hidden className="size-3.5" />
          3D
        </button>
        <button
          type="button"
          onClick={() => {
            play("click");
            setView("map");
          }}
          aria-pressed={view === "map"}
          className={
            view === "map"
              ? "game-btn-3d game-btn-primary px-4 py-2 text-xs"
              : "rounded-xl border-2 border-[#DCE7F7] bg-white px-4 py-2 text-xs font-bold text-[#525B7A] hover:border-[#7C2A90]"
          }
        >
          <MapIcon aria-hidden className="size-3.5" />
          {t("mapView")}
        </button>
        <button
          type="button"
          onClick={() => {
            play("click");
            setView("list");
          }}
          aria-pressed={view === "list"}
          className={
            view === "list"
              ? "game-btn-3d game-btn-primary px-4 py-2 text-xs"
              : "rounded-xl border-2 border-[#DCE7F7] bg-white px-4 py-2 text-xs font-bold text-[#525B7A] hover:border-[#7C2A90]"
          }
        >
          <List aria-hidden className="size-3.5" />
          {t("listView")}
        </button>
      </div>

      {view === "3d" ? (
        <LevelFlowchart3D stops={stops} />
      ) : view === "map" ? (
        <div
          className="game-card-3d relative overflow-hidden rounded-3xl px-4 py-6"
          style={{ minHeight: totalHeight }}
        >
          {/* Lightweight radial glow accents (zero blur-3xl GPU overhead) */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-10 left-8 size-44 rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(0,155,133,0.14) 0%, transparent 70%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute right-8 bottom-12 size-52 rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(124,42,144,0.12) 0%, transparent 70%)",
            }}
          />

          {/* Winding SVG Flowchart Connector Pipes */}
          <svg
            aria-hidden
            viewBox={`0 0 100 ${totalHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
          >
            {stops.map((stop, idx) => {
              if (idx >= stops.length - 1) return null;
              const x1 = X_POSITIONS[idx % X_POSITIONS.length];
              const y1 = TOP_PAD + idx * STEP_HEIGHT;
              const x2 = X_POSITIONS[(idx + 1) % X_POSITIONS.length];
              const y2 = TOP_PAD + (idx + 1) * STEP_HEIGHT;
              const midY = (y1 + y2) / 2;
              const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

              const isLit = stop.status === "completed";
              return (
                <g key={`pipe-${stop.id}`}>
                  {/* Outer track */}
                  <path
                    d={d}
                    fill="none"
                    stroke="#DCE7F7"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  {/* Inner power cable */}
                  <path
                    d={d}
                    fill="none"
                    stroke={isLit ? "#009B85" : "#94A3B8"}
                    strokeWidth={isLit ? "2.1" : "1.4"}
                    strokeDasharray={isLit ? undefined : "3 3"}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* 3D Interactive Level Pedestal Nodes */}
          <ol className="relative z-10" style={{ height: totalHeight - 48 }}>
            {stops.map((stop, idx) => {
              const leftPct = X_POSITIONS[idx % X_POSITIONS.length];
              const topPx = TOP_PAD + idx * STEP_HEIGHT;
              const isLocked = stop.status === "locked";
              const isCompleted = stop.status === "completed";
              const isAvailable = stop.status === "available";

              const pedestal = (
                <motion.div
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.06, type: "spring", stiffness: 260, damping: 18 }}
                  whileHover={isLocked ? undefined : { scale: 1.07, y: -4 }}
                  whileTap={isLocked ? undefined : { scale: 0.96, y: 3 }}
                  className="relative flex flex-col items-center text-center"
                >
                  {/* Floating Bibo Mascot beside the active quest node */}
                  {isAvailable ? (
                    <div className="pointer-events-none absolute -top-6 -left-24 hidden sm:block">
                      <RobotMascot mood="cheering" size="sm" />
                    </div>
                  ) : null}

                  {/* Floating bouncing "START" tag on active node */}
                  {isAvailable ? (
                    <motion.span
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="mb-2 rounded-full border-2 border-yellow-200 bg-gradient-to-b from-amber-300 to-amber-500 px-3 py-0.5 text-[11px] font-black tracking-wide text-slate-950 uppercase shadow-lg"
                    >
                      {t("status.available")}
                    </motion.span>
                  ) : null}

                  {/* 3 Golden Stars above completed levels */}
                  {isCompleted ? (
                    <div className="mb-1.5 flex items-center gap-0.5 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]">
                      <Star aria-hidden className="size-3.5 fill-amber-300" />
                      <Star aria-hidden className="-mt-1.5 size-4 fill-amber-300" />
                      <Star aria-hidden className="size-3.5 fill-amber-300" />
                    </div>
                  ) : null}

                  {/* Circular 3D Level Button */}
                  <div className="relative">
                    {isAvailable ? (
                      <span
                        aria-hidden
                        className="animate-pulse-ring pointer-events-none absolute -inset-2 rounded-full border-4 border-cyan-300/70"
                      />
                    ) : null}
                    <span
                      className={`relative flex items-center justify-center rounded-full ${
                        isCompleted
                          ? "game-node-completed size-18 text-slate-950"
                          : isAvailable
                            ? "game-node-available size-20 text-white"
                            : "game-node-locked size-16 text-slate-400"
                      }`}
                    >
                      {isCompleted ? (
                        <Check aria-hidden className="size-8 stroke-[3.5]" />
                      ) : isAvailable ? (
                        <Play aria-hidden className="ml-1 size-9 fill-current" />
                      ) : (
                        <Lock aria-hidden className="size-6" />
                      )}
                    </span>
                  </div>

                  {/* Level Info Plate */}
                  <div className="mt-3 max-w-[205px] rounded-2xl border-2 border-[#DCE7F7] bg-white/95 px-3.5 py-2 shadow-md">
                    <span className="block text-[10px] font-black tracking-wider text-[#009B85] uppercase">
                      {t("chapterNumber", { number: formatNumber(stop.position, locale) })} •{" "}
                      <span className="text-[#F6921E]">
                        +{formatNumber(stop.xpReward, locale)} XP
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs font-extrabold leading-snug text-[#1B1F3B]">
                      {stop.title}
                    </span>
                  </div>
                </motion.div>
              );

              return (
                <li
                  key={stop.id}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPx}px`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  {isLocked ? (
                    <div className="cursor-not-allowed opacity-80" aria-disabled="true">
                      {pedestal}
                    </div>
                  ) : (
                    <Link
                      href={`/student/missions/${stop.id}`}
                      onClick={() => play("unlock")}
                      className="block"
                    >
                      {pedestal}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <ol className="space-y-3">
          {stops.map((stop) => {
            const isLocked = stop.status === "locked";
            return (
              <li key={stop.id}>
                {isLocked ? (
                  <div className="game-card-3d flex items-center justify-between gap-3 rounded-2xl p-4 opacity-65">
                    <div className="flex items-center gap-3">
                      <span className="game-node-locked flex size-11 shrink-0 items-center justify-center rounded-full text-slate-400">
                        <Lock aria-hidden className="size-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#525B7A]">
                          {t("chapterNumber", { number: formatNumber(stop.position, locale) })}
                        </p>
                        <p className="text-sm font-extrabold text-[#1B1F3B]">{stop.title}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#525B7A]">{t("status.locked")}</span>
                  </div>
                ) : (
                  <Link
                    href={`/student/missions/${stop.id}`}
                    onClick={() => play("unlock")}
                    className="game-card-3d flex items-center justify-between gap-3 rounded-2xl p-4 transition hover:border-cyan-400/60"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
                          stop.status === "completed"
                            ? "game-node-completed text-slate-950"
                            : "game-node-available text-white"
                        }`}
                      >
                        {stop.status === "completed" ? (
                          <Check aria-hidden className="size-5 stroke-[3]" />
                        ) : (
                          <Sparkles aria-hidden className="size-5" />
                        )}
                      </span>
                      <div>
                        <p className="text-xs font-black text-[#009B85]">
                          {t("chapterNumber", { number: formatNumber(stop.position, locale) })} •{" "}
                          <span className="text-[#F6921E]">
                            +{formatNumber(stop.xpReward, locale)} XP
                          </span>
                        </p>
                        <p className="text-sm font-extrabold text-[#1B1F3B]">{stop.title}</p>
                      </div>
                    </div>
                    <span className="game-btn-3d game-btn-emerald px-3.5 py-1.5 text-xs">
                      {t(`status.${stop.status}`)}
                    </span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

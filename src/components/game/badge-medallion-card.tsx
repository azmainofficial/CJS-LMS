"use client";

import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, CalendarCheck2, Sparkles, Star } from "lucide-react";
import {
  SpriteStackCanvas,
  type SpriteStackPreset,
} from "@/components/game/sprite-stack-canvas";

export interface InspectableBadge {
  id: string;
  title: string;
  description: string;
  awardedAt?: string | null;
}

interface BadgeMedallionCardProps {
  badge: InspectableBadge;
  earnedDateLabel?: string | null;
  criteriaHeading: string;
  tiltHint: string;
  celebrateLabel: string;
  backLabel: string;
  onCelebrate: () => void;
  onBack: () => void;
}

function pickMedallionPreset(badge: InspectableBadge): SpriteStackPreset {
  const text = `${badge.id} ${badge.title}`.toLowerCase();
  if (text.includes("robot") || text.includes("bibo") || text.includes("bot")) {
    return "robot";
  }
  if (text.includes("circuit") || text.includes("chip") || text.includes("code") || text.includes("sensor")) {
    return "microchip";
  }
  if (text.includes("gear") || text.includes("build") || text.includes("maker") || text.includes("engineer")) {
    return "gear";
  }
  return "trophy";
}

/**
 * Tactile 3D-perspective medallion inspection card (CSS 3D tilt + specular metallic sheen
 * + lightweight 2D-canvas `SpriteStackCanvas` turntable — zero extra WebGL context).
 */
export function BadgeMedallionCard({
  badge,
  earnedDateLabel,
  criteriaHeading,
  tiltHint,
  celebrateLabel,
  backLabel,
  onCelebrate,
  onBack,
}: BadgeMedallionCardProps) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35, active: false });

  const preset = pickMedallionPreset(badge);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 20;
    const rx = (0.5 - py) * 16;
    setTilt({
      rx,
      ry,
      mx: Math.round(px * 100),
      my: Math.round(py * 100),
      active: true,
    });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 35, active: false });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white/90 px-3.5 py-1.5 text-xs font-black text-[#0F274A] transition hover:bg-white"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {backLabel}
        </button>

        <button
          type="button"
          onClick={onCelebrate}
          className="rbx-btn-gold inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black"
        >
          <Sparkles aria-hidden className="size-3.5" />
          {celebrateLabel}
        </button>
      </div>

      <div className="[perspective:920px]">
        <div
          ref={cardRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetTilt}
          onPointerCancel={resetTilt}
          style={
            {
              "--mx": `${tilt.mx}%`,
              "--my": `${tilt.my}%`,
              transform: reducedMotion
                ? undefined
                : `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
            } as React.CSSProperties
          }
          className={`badge-medallion-surface relative overflow-hidden rounded-3xl p-5 text-center text-[#1B1F3B] ${
            tilt.active ? "duration-75" : "duration-300"
          } transition-transform ease-out will-change-transform`}
        >
          {/* Specular metallic foil sheen tracking pointer */}
          <div aria-hidden className="badge-medallion-sheen pointer-events-none absolute inset-0" />

          <div className="relative z-10 flex flex-col items-center">
            {/* Raised metallic medallion coin bezel */}
            <div className="relative flex size-32 items-center justify-center rounded-full border-4 border-[#FFF6C2] bg-gradient-to-br from-[#FFE873] via-[#FBB03B] to-[#C97600] shadow-[0_14px_28px_-8px_rgba(146,79,0,0.45),inset_0_3px_8px_rgba(255,255,255,0.85)]">
              <div className="flex size-24 items-center justify-center rounded-full border-2 border-[#FFF8D6]/85 bg-[#1B1F3B]/92 shadow-inner">
                <SpriteStackCanvas preset={preset} size={88} />
              </div>
              <span
                aria-hidden
                className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border-2 border-white bg-[#00A86B] text-white shadow-sm"
              >
                <Star className="size-4 fill-[#FFE552] text-[#FFE552]" />
              </span>
            </div>

            <h3 className="mt-4 text-lg font-black tracking-tight text-[#0F274A]">
              {badge.title}
            </h3>

            {earnedDateLabel ? (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#E6FAF2] px-3 py-1 text-[11px] font-extrabold text-[#006940]">
                <CalendarCheck2 aria-hidden className="size-3.5" />
                {earnedDateLabel}
              </p>
            ) : null}

            <div className="mt-3 w-full rounded-2xl border border-white/85 bg-white/80 px-4 py-3 text-left shadow-xs">
              <p className="text-[10px] font-black tracking-wider text-[#6E4800] uppercase">
                {criteriaHeading}
              </p>
              <p className="mt-1 text-xs font-bold leading-relaxed text-[#1E3B63]">
                {badge.description}
              </p>
            </div>

            {!reducedMotion ? (
              <p className="mt-3 text-[11px] font-bold text-[#6E4800]/90">{tiltHint}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

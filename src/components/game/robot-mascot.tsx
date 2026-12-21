"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface RobotMascotProps {
  mood?: "happy" | "cheering" | "thinking" | "hero";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "size-14",
  md: "size-20",
  lg: "size-32",
} as const;

/**
 * Animated 3D-shaded cartoon robot mascot ("Bibo") powered by Framer Motion + SVG.
 * Uses unique `useId()` gradient IDs (safe for multiple instances per page),
 * zero expensive CSS blur/drop-shadow filters, and respects `prefers-reduced-motion`.
 */
export function RobotMascot({
  mood = "happy",
  size = "md",
  className = "",
}: RobotMascotProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion();

  const bodyId = `biboBody-${uid}`;
  const visorId = `biboVisor-${uid}`;
  const chestId = `biboChest-${uid}`;

  const eyeColor =
    mood === "cheering"
      ? "#009B85"
      : mood === "thinking"
        ? "#FBB03B"
        : "#38BDF8";

  return (
    <motion.div
      animate={
        reducedMotion
          ? undefined
          : { y: [0, -5, 0], rotate: mood === "cheering" ? [-2, 2, -2] : 0 }
      }
      transition={{
        duration: mood === "cheering" ? 1.4 : 2.8,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      className={`relative inline-flex shrink-0 items-center justify-center ${SIZE_MAP[size]} ${className}`}
    >
      {/* Lightweight radial glow (no CSS filter blur) */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(0,155,133,0.22) 0%, rgba(124,42,144,0.08) 55%, transparent 72%)",
        }}
      />
      <svg
        viewBox="0 0 140 140"
        role="img"
        aria-label="Bibo robot mascot"
        className="relative z-10 size-full"
      >
        <defs>
          <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#E0F7F4" />
            <stop offset="100%" stopColor="#99E6DA" />
          </linearGradient>
          <linearGradient id={visorId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1B1F3B" />
            <stop offset="100%" stopColor="#312E81" />
          </linearGradient>
          <linearGradient id={chestId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9D3FB5" />
            <stop offset="100%" stopColor="#7C2A90" />
          </linearGradient>
        </defs>

        {/* Antenna */}
        <line
          x1="70"
          y1="28"
          x2="70"
          y2="12"
          stroke="#009B85"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <motion.circle
          cx="70"
          cy="11"
          r="7"
          fill="#EC1D5A"
          animate={reducedMotion ? undefined : { scale: [1, 1.2, 1], opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          style={{ transformOrigin: "70px 11px" }}
        />

        {/* Hover shadow */}
        <ellipse cx="70" cy="131" rx="28" ry="5" fill="#1B1F3B" opacity="0.18" />

        {/* Left & Right Arms */}
        <motion.rect
          x="14"
          y="78"
          width="16"
          height="32"
          rx="8"
          fill={`url(#${bodyId})`}
          stroke="#009B85"
          strokeWidth="2.5"
          animate={
            reducedMotion
              ? undefined
              : mood === "cheering"
                ? { rotate: [-25, -45, -25] }
                : { rotate: [0, 6, 0] }
          }
          transition={{ duration: 1.4, repeat: Infinity }}
          style={{ transformOrigin: "26px 82px" }}
        />
        <motion.rect
          x="110"
          y="78"
          width="16"
          height="32"
          rx="8"
          fill={`url(#${bodyId})`}
          stroke="#009B85"
          strokeWidth="2.5"
          animate={
            reducedMotion
              ? undefined
              : mood === "cheering"
                ? { rotate: [25, 45, 25] }
                : { rotate: [0, -6, 0] }
          }
          transition={{ duration: 1.4, repeat: Infinity }}
          style={{ transformOrigin: "114px 82px" }}
        />

        {/* Torso */}
        <rect
          x="36"
          y="76"
          width="68"
          height="46"
          rx="18"
          fill={`url(#${chestId})`}
          stroke="#D8B4FE"
          strokeWidth="3"
        />
        {/* Chest power core */}
        <circle cx="70" cy="98" r="10" fill="#1B1F3B" stroke="#FBB03B" strokeWidth="2.5" />
        <motion.circle
          cx="70"
          cy="98"
          r="5"
          fill={eyeColor}
          animate={reducedMotion ? undefined : { opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />

        {/* Head (3D beveled dome) */}
        <rect
          x="26"
          y="26"
          width="88"
          height="58"
          rx="24"
          fill={`url(#${bodyId})`}
          stroke="#009B85"
          strokeWidth="3"
        />
        {/* Top specular gloss */}
        <ellipse cx="58" cy="34" rx="22" ry="5" fill="#FFFFFF" opacity="0.65" />

        {/* Ear Bolts */}
        <rect
          x="18"
          y="45"
          width="9"
          height="20"
          rx="4.5"
          fill="#F6921E"
          stroke="#C26A09"
          strokeWidth="2"
        />
        <rect
          x="113"
          y="45"
          width="9"
          height="20"
          rx="4.5"
          fill="#F6921E"
          stroke="#C26A09"
          strokeWidth="2"
        />

        {/* Face Visor */}
        <rect
          x="36"
          y="38"
          width="68"
          height="36"
          rx="14"
          fill={`url(#${visorId})`}
          stroke="#009B85"
          strokeWidth="2"
        />

        {/* Glowing animated eyes */}
        {mood === "cheering" ? (
          <>
            <path
              d="M48 56 Q55 47 62 56"
              fill="none"
              stroke={eyeColor}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M78 56 Q85 47 92 56"
              fill="none"
              stroke={eyeColor}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <motion.ellipse
              cx="55"
              cy="54"
              rx="6.5"
              ry="7.5"
              fill={eyeColor}
              animate={reducedMotion ? undefined : { scaleY: [1, 1, 0.15, 1] }}
              transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.9, 0.95, 1] }}
              style={{ transformOrigin: "55px 54px" }}
            />
            <motion.ellipse
              cx="85"
              cy="54"
              rx="6.5"
              ry="7.5"
              fill={eyeColor}
              animate={reducedMotion ? undefined : { scaleY: [1, 1, 0.15, 1] }}
              transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.9, 0.95, 1] }}
              style={{ transformOrigin: "85px 54px" }}
            />
            <circle cx="57" cy="51" r="2.2" fill="#FFFFFF" />
            <circle cx="87" cy="51" r="2.2" fill="#FFFFFF" />
          </>
        )}

        {/* Smile */}
        <path
          d={mood === "thinking" ? "M62 66 L78 65" : "M59 64 Q70 72 81 64"}
          fill="none"
          stroke={eyeColor}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}

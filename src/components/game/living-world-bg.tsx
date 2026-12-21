"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Living sunlit Creative Juniors sky backdrop:
 * soft drifting clouds + twinkling brand stars (GPU-composited transform/opacity only,
 * automatically paused when `prefers-reduced-motion: reduce` is enabled).
 */
export function LivingWorldBg({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();

  return (
    <div className="game-world-bg relative flex-1 overflow-x-clip text-foreground">
      {/* Animated Sky Layer */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Drifting Cloud 1 */}
        <motion.svg
          viewBox="0 0 220 90"
          className="absolute top-20 -left-16 w-48 opacity-65 sm:w-64"
          animate={reduced ? undefined : { x: [0, 60, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M35 72 H185 C202 72 212 60 212 48 C212 36 200 26 184 28 C178 12 162 4 144 8 C134 -2 112 -2 100 10 C86 6 70 14 66 28 C44 26 24 38 24 54 C24 65 29 72 35 72 Z"
            fill="#FFFFFF"
          />
        </motion.svg>

        {/* Drifting Cloud 2 */}
        <motion.svg
          viewBox="0 0 220 90"
          className="absolute top-36 -right-12 w-44 opacity-55 sm:w-60"
          animate={reduced ? undefined : { x: [0, -55, 0] }}
          transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M35 72 H185 C202 72 212 60 212 48 C212 36 200 26 184 28 C178 12 162 4 144 8 C134 -2 112 -2 100 10 C86 6 70 14 66 28 C44 26 24 38 24 54 C24 65 29 72 35 72 Z"
            fill="#FFFFFF"
          />
        </motion.svg>

        {/* Twinkling Brand Stars */}
        <motion.span
          className="absolute top-28 left-[18%] text-lg text-[#FBB03B]"
          animate={reduced ? undefined : { scale: [0.85, 1.25, 0.85], opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 3.2, repeat: Infinity }}
        >
          ✦
        </motion.span>
        <motion.span
          className="absolute top-52 right-[22%] text-base text-[#EC1D5A]"
          animate={reduced ? undefined : { scale: [1.1, 0.75, 1.1], opacity: [0.35, 0.9, 0.35] }}
          transition={{ duration: 4.1, repeat: Infinity }}
        >
          ✦
        </motion.span>
        <motion.span
          className="absolute bottom-36 left-[12%] text-xl text-[#009B85]"
          animate={reduced ? undefined : { scale: [0.8, 1.2, 0.8], opacity: [0.3, 0.85, 0.3] }}
          transition={{ duration: 3.8, repeat: Infinity }}
        >
          ✦
        </motion.span>
        <motion.span
          className="absolute bottom-24 right-[14%] text-lg text-[#7C2A90]"
          animate={reduced ? undefined : { scale: [0.9, 1.3, 0.9], opacity: [0.35, 0.85, 0.35] }}
          transition={{ duration: 4.5, repeat: Infinity }}
        >
          ✦
        </motion.span>
      </div>

      {/* Foreground Content */}
      <div className="game-grid-overlay relative z-10 min-h-full">{children}</div>
    </div>
  );
}

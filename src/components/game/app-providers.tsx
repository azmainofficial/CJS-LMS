"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { GameSoundProvider } from "@/components/game/sound-provider";

/**
 * Root client providers for Creative Juniors LMS:
 * - Honors OS-level `prefers-reduced-motion` across every Framer Motion animation
 * - Provides synthesized Web Audio game SFX + mute persistence
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <GameSoundProvider>{children}</GameSoundProvider>
    </MotionConfig>
  );
}

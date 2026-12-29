"use client";

import dynamic from "next/dynamic";
import { RobotMascot } from "@/components/game/robot-mascot";

interface Bibo3DLazyProps {
  className?: string;
  modelUrl?: string;
  mood?: "hero" | "happy" | "cheering";
}

const Bibo3DScene = dynamic(
  () => import("@/components/game/bibo-3d-scene").then((m) => m.Bibo3DScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex size-full items-center justify-center">
        <RobotMascot mood="hero" size="lg" />
      </div>
    ),
  },
);

/**
 * Lazy-loaded client wrapper around `Bibo3DScene` (`ssr: false`) with a fixed-size
 * zero-CLS container so Three.js (~153 KB gzipped) is split off `/sign-in`'s
 * synchronous JS bundle while rendering Bibo instantly.
 */
export function Bibo3DLazy({
  className = "h-48 w-48 sm:h-56 sm:w-56",
  modelUrl,
  mood = "hero",
}: Bibo3DLazyProps) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <Bibo3DScene mood={mood} modelUrl={modelUrl} className="size-full" />
    </div>
  );
}

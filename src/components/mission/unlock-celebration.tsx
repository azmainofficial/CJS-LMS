"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Sparkles, Star } from "lucide-react";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";

interface UnlockCelebrationProps {
  heading: string;
  outroText: string;
  xpLabel: string;
}

/**
 * Frosted Liquid-Glass Victory Celebration Card with cheering Bibo,
 * gold stars, confetti burst, and replayable victory fanfare!
 */
export function UnlockCelebration({
  heading,
  outroText,
  xpLabel,
}: UnlockCelebrationProps) {
  const { play } = useGameSound();
  const [confettiTrigger, setConfettiTrigger] = useState(1);

  useEffect(() => {
    play("fanfare");
  }, [play]);

  return (
    <motion.section
      id="step-review"
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 240, damping: 18 }}
      className="rbx-panel relative overflow-hidden rounded-3xl border-[#86F7C7] p-6"
    >
      <ConfettiBurst trigger={confettiTrigger} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <RobotMascot mood="cheering" size="md" />
          <div>
            <div className="flex items-center gap-1 text-[#F59E0B]">
              <Star aria-hidden className="size-4 fill-[#FFC400]" />
              <Star aria-hidden className="size-5 fill-[#FFC400]" />
              <Star aria-hidden className="size-4 fill-[#FFC400]" />
            </div>
            <h2 className="mt-1 flex items-center gap-2 text-xl font-black text-[#007547]">
              <Award aria-hidden className="size-5" />
              {heading}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            play("fanfare");
            setConfettiTrigger((n) => n + 1);
          }}
          className="rbx-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-black"
        >
          <Sparkles aria-hidden className="size-4" />
          {xpLabel}
        </button>
      </div>
      {outroText ? (
        <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/90 bg-white/85 p-4 text-sm font-semibold leading-relaxed text-[#0F274A]">
          {outroText}
        </p>
      ) : null}
    </motion.section>
  );
}

"use client";

import { useRef, type ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

/**
 * Scrolltide-style glowing energy rail pinned cleanly below the frosted Roblox top bar.
 */
export function ScrollQuestRail() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed top-[4.2rem] right-0 left-0 z-40 h-1.5 bg-white/40"
    >
      <motion.div
        style={{ scaleX, transformOrigin: "0% 50%" }}
        className="rbx-xp-fill h-full w-full"
      />
    </div>
  );
}

/**
 * Scroll-driven parallax stage wrapper (Scrolltide pattern):
 * lifts and scales each quest section smoothly as it enters the viewport.
 */
export function ScrollStage({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 94%", "start 60%"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.98, 1]);
  const opacity = useTransform(scrollYProgress, [0, 1], [0.75, 1]);

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div ref={ref} style={{ y, scale, opacity }} className={className}>
      {children}
    </motion.div>
  );
}

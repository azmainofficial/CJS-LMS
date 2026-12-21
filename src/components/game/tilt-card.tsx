"use client";

import { useRef, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

interface TiltCardProps {
  children: ReactNode;
  className?: string;
}

/**
 * Interactive 3D perspective tilt card for game world regions & quest cards.
 * Uses GPU-driven Framer Motion values (zero React re-renders per mouse move),
 * caches bounding rect on pointerenter, and disables tilt on touch/reduced-motion.
 */
export function TiltCard({ children, className = "" }: TiltCardProps) {
  const reducedMotion = useReducedMotion();
  const rectRef = useRef<DOMRect | null>(null);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 280, damping: 22 });
  const rotateY = useSpring(rawRotateY, { stiffness: 280, damping: 22 });

  function handlePointerEnter(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || e.pointerType !== "mouse") return;
    rectRef.current = e.currentTarget.getBoundingClientRect();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const rect = rectRef.current ?? e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateX.set(-y * 9);
    rawRotateY.set(x * 9);
  }

  function handlePointerLeave() {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  return (
    <div style={{ perspective: 900 }} className="w-full">
      <motion.div
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        whileTap={reducedMotion ? undefined : { scale: 0.985 }}
        style={{
          rotateX: reducedMotion ? 0 : rotateX,
          rotateY: reducedMotion ? 0 : rotateY,
          transformStyle: "preserve-3d",
        }}
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}

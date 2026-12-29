"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { RobotMascot } from "@/components/game/robot-mascot";
import { useGameSound } from "@/components/game/sound-provider";

const TIP_KEYS = ["tip1", "tip2", "tip3", "tip4"] as const;

function getContextKey(pathname: string): "signIn" | "avatar" | "mission" | "course" | "notifications" | "home" {
  if (pathname.startsWith("/sign-in")) return "signIn";
  if (pathname.includes("/avatar")) return "avatar";
  if (pathname.includes("/missions/")) return "mission";
  if (pathname.includes("/courses/")) return "course";
  if (pathname.includes("/notifications")) return "notifications";
  return "home";
}

/**
 * Persistent clickable talking Bibo robot companion in the bottom-right corner.
 * Gives context-aware bilingual EN/BN encouragement, chirps with Web Audio SFX,
 * and can be tucked away into a tiny floating pill whenever the student wants.
 */
export function BiboCompanion() {
  const pathname = usePathname() ?? "/";
  const t = useTranslations("BiboBuddy");
  const { play } = useGameSound();
  const reducedMotion = useReducedMotion();

  const [minimized, setMinimized] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(-1);
  const [hopCount, setHopCount] = useState(0);

  const contextKey = getContextKey(pathname);
  const hasStudentBottomNav = pathname.startsWith("/student");
  const bottomPosClass = hasStudentBottomNav ? "bottom-20 md:bottom-5" : "bottom-4 md:bottom-5";
  const message =
    tipIndex < 0 ? t(`context.${contextKey}`) : t(`tips.${TIP_KEYS[tipIndex % TIP_KEYS.length]}`);

  function handlePokeBibo() {
    play("chirp");
    setHopCount((c) => c + 1);
    if (!bubbleOpen) {
      setBubbleOpen(true);
      setTipIndex(-1);
    } else {
      setTipIndex((i) => i + 1);
    }
  }

  if (minimized) {
    return (
      <div className={`fixed right-3 z-40 md:right-5 ${bottomPosClass}`}>
        <button
          type="button"
          onClick={() => {
            play("pop");
            setMinimized(false);
            setBubbleOpen(true);
          }}
          aria-label={t("openLabel")}
          className="game-btn-3d game-btn-emerald size-12 rounded-full p-0 shadow-lg"
        >
          <MessageCircle aria-hidden className="size-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none fixed right-3 z-40 flex flex-col items-end gap-2 md:right-5 ${bottomPosClass}`}
    >
      <AnimatePresence>
        {bubbleOpen ? (
          <motion.div
            key={`${contextKey}-${tipIndex}`}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.92 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto relative max-w-[260px] rounded-2xl border-2 border-[#009B85] bg-white px-4 py-3 text-xs font-bold leading-relaxed text-[#1B1F3B] shadow-xl"
          >
            <button
              type="button"
              onClick={() => {
                play("click");
                setBubbleOpen(false);
              }}
              aria-label={t("closeBubble")}
              className="absolute top-2 right-2 rounded-full p-0.5 text-[#525B7A] hover:bg-[#EEF4FC] hover:text-[#1B1F3B]"
            >
              <X aria-hidden className="size-3.5" />
            </button>
            <p className="pr-5 text-[10px] font-black tracking-wider text-[#009B85] uppercase">
              {t("name")}
            </p>
            <p className="mt-1">{message}</p>
            <button
              type="button"
              onClick={handlePokeBibo}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-black text-[#7C2A90] hover:underline"
            >
              {t("nextTip")}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="pointer-events-auto relative flex items-end gap-0.5">
        <button
          type="button"
          onClick={() => {
            play("click");
            setMinimized(true);
            setBubbleOpen(false);
          }}
          aria-label={t("hideLabel")}
          title={t("hideLabel")}
          className="group flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#009B85]"
        >
          <span className="flex size-7 items-center justify-center rounded-full border-2 border-[#DCE7F7] bg-white text-[#525B7A] shadow-xs transition group-hover:border-[#EC1D5A] group-hover:text-[#EC1D5A]">
            <X aria-hidden className="size-3.5" />
          </span>
        </button>

        <motion.button
          type="button"
          onClick={handlePokeBibo}
          aria-label={t("pokeLabel")}
          title={t("pokeLabel")}
          key={hopCount}
          animate={reducedMotion || hopCount === 0 ? undefined : { y: [0, -14, 0] }}
          transition={{ duration: 0.38, ease: "easeOut" }}
          className="flex size-16 items-center justify-center rounded-full border-2 border-[#009B85] bg-white/95 shadow-[0_6px_0_#006C5C,0_12px_20px_-6px_rgba(0,155,133,0.45)] transition hover:scale-105 active:translate-y-1"
        >
          <RobotMascot mood={bubbleOpen ? "cheering" : "happy"} size="sm" />
        </motion.button>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Compass, LogOut, Palette, Star, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { signOutAction } from "@/actions/auth";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { useGameSound } from "@/components/game/sound-provider";
import type { AvatarConfig } from "@/lib/validation/avatar";

interface StudentHudProps {
  studentName: string;
  avatar?: AvatarConfig | null;
  levelLabel: string;
  xpProgressPercent: number;
  unreadCount: number;
  unreadLabel: string;
}

/**
 * Interactive Student Game HUD + Mobile Bottom Game Dock.
 * - Top bar: mini avatar, golden Level/XP pill with mini rainbow progress bar,
 *   Web Audio Sound toggle, and Sign Out.
 * - Nav dock: tactile 3D game buttons with active-route glow, inline on desktop
 *   and docked at the bottom of the screen on mobile phones!
 */
export function StudentHud({
  studentName,
  avatar,
  levelLabel,
  xpProgressPercent,
  unreadCount,
  unreadLabel,
}: StudentHudProps) {
  const pathname = usePathname() ?? "/student";
  const t = useTranslations("StudentNav");
  const tHud = useTranslations("GameHud");
  const { muted, toggleMute, play } = useGameSound();

  const isAdventure =
    pathname === "/student" ||
    pathname.startsWith("/student/courses") ||
    pathname.startsWith("/student/missions");
  const isAvatar = pathname.startsWith("/student/avatar");
  const isNotifications = pathname.startsWith("/student/notifications");

  return (
    <>
      {/* Top Floating Game HUD Bar */}
      <nav
        aria-label={t("ariaLabel")}
        className="game-card-3d flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 sm:px-4"
      >
        {/* Left: Mini Avatar + Desktop Nav Tabs */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/student/avatar"
            onClick={() => play("click")}
            className="flex items-center gap-2 rounded-xl pr-1 transition hover:opacity-90"
            title={studentName}
          >
            <AvatarRenderer avatar={avatar} size="sm" className="border-2 border-[#009B85]" />
          </Link>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/student"
              onClick={() => play("click")}
              className={`game-btn-3d px-3.5 py-2 text-xs ${
                isAdventure ? "game-btn-emerald" : "game-btn-primary opacity-85 hover:opacity-100"
              }`}
            >
              <Compass aria-hidden className="size-4" />
              {t("myAdventure")}
            </Link>
            <Link
              href="/student/avatar"
              onClick={() => play("click")}
              className={`game-btn-3d px-3.5 py-2 text-xs ${
                isAvatar ? "game-btn-pink" : "game-btn-primary opacity-85 hover:opacity-100"
              }`}
            >
              <Palette aria-hidden className="size-4" />
              {t("avatar")}
            </Link>
            <Link
              href="/student/notifications"
              onClick={() => play("click")}
              className={`relative inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                isNotifications
                  ? "border-[#7C2A90] bg-[#FAF5FF] text-[#7C2A90]"
                  : "border-[#DCE7F7] bg-[#F5F9FF] text-[#1B1F3B] hover:border-[#009B85]"
              }`}
            >
              <Bell aria-hidden className="size-4 text-[#7C2A90]" />
              <span>{t("notifications")}</span>
              {unreadCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#EC1D5A] px-1.5 py-0.5 text-[10px] font-black text-white">
                  {unreadLabel}
                </span>
              ) : null}
            </Link>
          </div>
        </div>

        {/* Right: Golden Level/XP Pill + Sound Toggle + Sign Out */}
        <div className="flex items-center gap-2">
          <div className="flex flex-col gap-1 rounded-2xl border-2 border-[#FBB03B] bg-gradient-to-b from-[#FFF9E2] to-[#FFE8A3] px-3 py-1.5 shadow-xs">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#8A4B00]">
              <Star aria-hidden className="size-3.5 fill-[#F6921E] text-[#F6921E]" />
              <span>{levelLabel}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className="cj-rainbow-bar h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(8, Math.min(100, xpProgressPercent))}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? tHud("soundOff") : tHud("soundOn")}
            title={muted ? tHud("soundOff") : tHud("soundOn")}
            aria-pressed={!muted}
            className={`flex size-9 items-center justify-center rounded-xl border-2 transition ${
              muted
                ? "border-[#DCE7F7] bg-[#F1F5F9] text-[#525B7A]"
                : "border-[#009B85]/40 bg-[#EBFFF9] text-[#009B85]"
            }`}
          >
            {muted ? (
              <VolumeX aria-hidden className="size-4" />
            ) : (
              <Volume2 aria-hidden className="size-4" />
            )}
          </button>

          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[#DCE7F7] bg-white px-2.5 text-xs font-bold text-[#525B7A] transition hover:border-[#EC1D5A]/50 hover:text-[#EC1D5A] sm:px-3"
              title={t("signOut")}
            >
              <LogOut aria-hidden className="size-3.5 sm:hidden" />
              <span className="hidden sm:inline">{t("signOut")}</span>
            </button>
          </form>
        </div>
      </nav>

      {/* Mobile Bottom Game Dock (fixed at bottom on small screens) */}
      <nav
        aria-label={t("ariaLabel")}
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#DCE7F7] bg-white/95 p-2 shadow-[0_8px_24px_-6px_rgba(27,31,59,0.22)] md:hidden"
      >
        <Link
          href="/student"
          onClick={() => play("click")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isAdventure
              ? "bg-[#009B85] text-white shadow-xs"
              : "text-[#525B7A] hover:bg-[#F5F9FF]"
          }`}
        >
          <Compass aria-hidden className="size-4" />
          <span className="truncate">{t("myAdventure")}</span>
        </Link>
        <Link
          href="/student/avatar"
          onClick={() => play("click")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isAvatar
              ? "bg-[#EC1D5A] text-white shadow-xs"
              : "text-[#525B7A] hover:bg-[#F5F9FF]"
          }`}
        >
          <Palette aria-hidden className="size-4" />
          <span className="truncate">{t("avatar")}</span>
        </Link>
        <Link
          href="/student/notifications"
          onClick={() => play("click")}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isNotifications
              ? "bg-[#7C2A90] text-white shadow-xs"
              : "text-[#525B7A] hover:bg-[#F5F9FF]"
          }`}
        >
          <Bell aria-hidden className="size-4" />
          <span className="truncate">{t("notifications")}</span>
          {unreadCount > 0 ? (
            <span className="absolute top-1 right-3 inline-flex min-w-4 items-center justify-center rounded-full bg-[#EC1D5A] px-1 text-[9px] font-black text-white">
              {unreadLabel}
            </span>
          ) : null}
        </Link>
      </nav>
    </>
  );
}

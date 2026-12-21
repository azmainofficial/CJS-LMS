"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Gamepad2,
  LogOut,
  Palette,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { signOutAction } from "@/actions/auth";
import { setLocaleAction } from "@/actions/locale";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { useGameSound } from "@/components/game/sound-provider";
import { type AppLocale, locales } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import type { AvatarConfig } from "@/lib/validation/avatar";

interface StudentGameTopBarProps {
  studentName: string;
  avatar?: AvatarConfig | null;
  level: number;
  xp: number;
  nextLevelXp: number;
  xpProgressPercent: number;
  completedStars: number;
  earnedBadgesCount: number;
  unreadCount: number;
}

/**
 * Polished Frosted-Glass Roblox Arcade Header & Top Navigation:
 * - Vibrant 3px top rainbow energy bar
 * - Recessed sky-tinted center nav dock with glossy 3D tactile arcade caps
 * - Upgraded Gamer Profile & Shiny XP Bar Chip with golden level badge + star counter
 * - Crisp tactile 3D utility caps for EN/বাংলা, Sound toggle, and Sign Out
 */
export function StudentGameTopBar({
  studentName,
  avatar,
  level,
  xp,
  nextLevelXp,
  xpProgressPercent,
  completedStars,
  unreadCount,
}: StudentGameTopBarProps) {
  const pathname = usePathname() ?? "/student";
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentNav");
  const tHud = useTranslations("GameHud");
  const tCommon = useTranslations("Common");
  const { muted, toggleMute, play } = useGameSound();

  const isAdventure =
    pathname === "/student" ||
    pathname.startsWith("/student/courses") ||
    pathname.startsWith("/student/missions");
  const isAvatar = pathname.startsWith("/student/avatar");
  const isNotifications = pathname.startsWith("/student/notifications");

  const unreadText = formatNumber(unreadCount, locale);

  return (
    <>
      <header className="rbx-topbar sticky top-0 z-50 w-full text-[#0F274A]">
        <div className="mx-auto flex min-h-[4.2rem] w-full max-w-[1440px] items-center justify-between gap-2.5 px-3 py-1.5 sm:px-5">
          {/* LEFT: Clean Brand Logo Capsule */}
          <Link
            href="/student"
            onClick={() => play("click")}
            className="flex shrink-0 items-center rounded-2xl px-1.5 py-1 transition hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF]"
            aria-label={tCommon("brand")}
          >
            <Image
              src="/logo.png"
              alt={tCommon("brand")}
              width={126}
              height={48}
              priority
              className="h-9 w-auto object-contain sm:h-10"
            />
          </Link>

          {/* CENTER: Frosted Liquid-Glass Pill Nav Dock */}
          <nav
            aria-label={t("ariaLabel")}
            className="rbx-track hidden items-center gap-1 rounded-full p-1 lg:flex"
          >
            <Link
              href="/student"
              onClick={() => play("click")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-black tracking-wide transition ${
                isAdventure
                  ? "rbx-btn-blue"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#008AE6]"
              }`}
            >
              <Gamepad2 aria-hidden className="size-4" />
              <span>{t("myAdventure")}</span>
            </Link>

            <Link
              href="/student/avatar"
              onClick={() => play("click")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-black tracking-wide transition ${
                isAvatar
                  ? "rbx-btn-purple"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#7224E6]"
              }`}
            >
              <Palette aria-hidden className="size-4 text-[#8B3DFF]" />
              <span>{t("avatar")}</span>
            </Link>

            <Link
              href="/student/notifications"
              onClick={() => play("click")}
              className={`relative inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-black tracking-wide transition ${
                isNotifications
                  ? "rbx-btn-gold"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#C77D00]"
              }`}
            >
              <Bell aria-hidden className="size-4 text-[#F59E0B]" />
              <span>{t("notifications")}</span>
              {unreadCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#FF2E63] px-1.5 py-0.5 text-[10px] font-black text-white shadow-sm">
                  {unreadText}
                </span>
              ) : null}
            </Link>
          </nav>

          {/* RIGHT: Frosted Glass Player Profile XP Pill + Circular Utility Caps */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Upgraded Frosted Glass Player Profile & Shiny XP Bar Pill */}
            <Link
              href="/student/avatar"
              onClick={() => play("click")}
              title={studentName}
              className="rbx-btn-white hidden items-center gap-2.5 rounded-full py-1 pr-3 pl-1.5 sm:inline-flex"
            >
              <div className="relative">
                <AvatarRenderer
                  avatar={avatar}
                  size="sm"
                  className="border-2 border-[#00A2FF] bg-[#E8F4FF]"
                />
                <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-white bg-[#FFC400] text-[10px] font-black text-[#4A2500] shadow-xs">
                  {formatNumber(level, locale)}
                </span>
              </div>

              <div className="min-w-[116px] text-left">
                <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                  <span className="text-[#0F274A]">
                    {tHud("levelShort", { level: formatNumber(level, locale) })}
                  </span>
                  <span className="text-[#0077CC]">
                    {formatNumber(xp, locale)}/{formatNumber(nextLevelXp, locale)} XP
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/80 shadow-inner">
                  <div
                    className="rbx-xp-fill h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(12, Math.min(100, xpProgressPercent))}%` }}
                  />
                </div>
              </div>

              <span className="hidden items-center gap-1 rounded-full border border-white/90 bg-[#FFF8DB]/90 px-2.5 py-1 text-[11px] font-black text-[#B45309] xl:inline-flex">
                <Star aria-hidden className="size-3.5 fill-[#FFC400] text-[#F59E0B]" />
                {formatNumber(completedStars, locale)}
              </span>
            </Link>

            {/* Compact Mobile Level Chip */}
            <div className="rbx-btn-gold inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-black sm:hidden">
              <Star aria-hidden className="size-3.5 fill-[#4A2500] text-[#4A2500]" />
              <span>{tHud("levelShort", { level: formatNumber(level, locale) })}</span>
            </div>

            {/* Frosted Segmented EN | বাংলা Pill */}
            <div
              role="group"
              aria-label={tCommon("languageLabel")}
              className="rbx-track inline-flex items-center rounded-full p-0.5"
            >
              {locales.map((item) => {
                const active = item === locale;
                return (
                  <form key={item} action={setLocaleAction.bind(null, item)}>
                    <button
                      type="submit"
                      lang={item}
                      aria-pressed={active}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-black transition ${
                        active
                          ? "rbx-btn-blue"
                          : "text-[#3B5980] hover:text-[#0F274A]"
                      }`}
                    >
                      {tCommon(item === "en" ? "english" : "bangla")}
                    </button>
                  </form>
                );
              })}
            </div>

            {/* Circular Glossy Sound Button */}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? tHud("soundOff") : tHud("soundOn")}
              title={muted ? tHud("soundOff") : tHud("soundOn")}
              aria-pressed={!muted}
              className={`flex size-9 items-center justify-center rounded-full transition ${
                muted ? "rbx-btn-white text-[#64748B]" : "rbx-btn-play"
              }`}
            >
              {muted ? (
                <VolumeX aria-hidden className="size-4" />
              ) : (
                <Volume2 aria-hidden className="size-4" />
              )}
            </button>

            {/* Frosted Glass Sign Out Pill */}
            <form action={signOutAction}>
              <button
                type="submit"
                title={t("signOut")}
                className="rbx-btn-white inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-black hover:text-[#E0174D] sm:px-3.5"
              >
                <LogOut aria-hidden className="size-3.5 sm:hidden" />
                <span className="hidden sm:inline">{t("signOut")}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom Arcade Nav Dock */}
      <nav
        aria-label={t("ariaLabel")}
        className="rbx-panel fixed inset-x-3 bottom-3 z-50 grid grid-cols-3 gap-2 rounded-2xl p-1.5 lg:hidden"
      >
        <Link
          href="/student"
          onClick={() => play("click")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isAdventure ? "rbx-btn-blue" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Gamepad2 aria-hidden className="size-4" />
          <span className="truncate">{t("myAdventure")}</span>
        </Link>
        <Link
          href="/student/avatar"
          onClick={() => play("click")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isAvatar ? "rbx-btn-purple" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Palette aria-hidden className="size-4" />
          <span className="truncate">{t("avatar")}</span>
        </Link>
        <Link
          href="/student/notifications"
          onClick={() => play("click")}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-black transition ${
            isNotifications ? "rbx-btn-gold" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Bell aria-hidden className="size-4" />
          <span className="truncate">{t("notifications")}</span>
          {unreadCount > 0 ? (
            <span className="absolute top-1 right-4 inline-flex min-w-4 items-center justify-center rounded-full bg-[#FF2E63] px-1 text-[9px] font-black text-white">
              {unreadText}
            </span>
          ) : null}
        </Link>
      </nav>
    </>
  );
}

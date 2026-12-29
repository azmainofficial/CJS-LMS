"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  Coins,
  Gamepad2,
  LogOut,
  Menu,
  Palette,
  ShoppingBag,
  Star,
  Users,
  Volume2,
  VolumeX,
  X,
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
  coins: number;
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
  coins,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuId = useId();
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    }

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (
        target &&
        !mobileMenuRef.current?.contains(target) &&
        !mobileMenuTriggerRef.current?.contains(target)
      ) {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const isAdventure =
    pathname === "/student" ||
    pathname.startsWith("/student/courses") ||
    pathname.startsWith("/student/missions");
  const isAvatar = pathname.startsWith("/student/avatar");
  const isShop = pathname.startsWith("/student/shop");
  const isCommunity = pathname.startsWith("/student/community");
  const isCertificates = pathname.startsWith("/student/certificates");
  const isNotifications = pathname.startsWith("/student/notifications");

  const unreadText = formatNumber(unreadCount, locale);

  return (
    <>
      <header className="rbx-topbar sticky top-0 z-50 w-full text-[#0F274A]">
        <div className="mx-auto flex min-h-[4.2rem] w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-1.5 sm:gap-2.5 sm:px-5">
          {/* LEFT: Clean Brand Logo Capsule */}
          <Link
            href="/student"
            onClick={() => play("click")}
            className="flex min-w-0 shrink-0 items-center rounded-2xl px-1 py-1 transition hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF] sm:px-1.5"
            aria-label={tCommon("brand")}
          >
            <Image
              src="/logo.png"
              alt={tCommon("brand")}
              width={126}
              height={48}
              priority
              className="h-8 w-auto object-contain sm:h-10"
            />
          </Link>

          {/* CENTER: Frosted Liquid-Glass Pill Nav Dock (icon-only on lg, labels from xl) */}
          <nav
            aria-label={t("ariaLabel")}
            className="rbx-track hidden items-center gap-1 rounded-full p-1 lg:flex"
          >
            <Link
              href="/student"
              onClick={() => play("click")}
              aria-current={isAdventure ? "page" : undefined}
              aria-label={t("myAdventure")}
              title={t("myAdventure")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isAdventure
                  ? "rbx-btn-blue"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#008AE6]"
              }`}
            >
              <Gamepad2 aria-hidden className="size-4" />
              <span className="hidden xl:inline">{t("myAdventure")}</span>
            </Link>

            <Link
              href="/student/community"
              onClick={() => play("click")}
              aria-current={isCommunity ? "page" : undefined}
              aria-label={t("myClass")}
              title={t("myClass")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isCommunity
                  ? "rbx-btn-blue"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#008AE6]"
              }`}
            >
              <Users
                aria-hidden
                className={`size-4 ${isCommunity ? "text-white" : "text-[#0088EB]"}`}
              />
              <span className="hidden xl:inline">{t("myClass")}</span>
            </Link>

            <Link
              href="/student/avatar"
              onClick={() => play("click")}
              aria-current={isAvatar ? "page" : undefined}
              aria-label={t("avatar")}
              title={t("avatar")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isAvatar
                  ? "rbx-btn-purple"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#7224E6]"
              }`}
            >
              <Palette
                aria-hidden
                className={`size-4 ${isAvatar ? "text-white" : "text-[#8B3DFF]"}`}
              />
              <span className="hidden xl:inline">{t("avatar")}</span>
            </Link>

            <Link
              href="/student/shop"
              onClick={() => play("click")}
              aria-current={isShop ? "page" : undefined}
              aria-label={t("shop")}
              title={t("shop")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isShop
                  ? "rbx-btn-play"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#008A55]"
              }`}
            >
              <ShoppingBag
                aria-hidden
                className={`size-4 ${isShop ? "text-white" : "text-[#00B06F]"}`}
              />
              <span className="hidden xl:inline">{t("shop")}</span>
            </Link>

            <Link
              href="/student/certificates"
              onClick={() => play("click")}
              aria-current={isCertificates ? "page" : undefined}
              aria-label={t("certificates")}
              title={t("certificates")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isCertificates
                  ? "rbx-btn-gold"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#C77D00]"
              }`}
            >
              <Award
                aria-hidden
                className={`size-4 ${isCertificates ? "text-[#4A2500]" : "text-[#B77900]"}`}
              />
              <span className="hidden xl:inline">{t("certificates")}</span>
            </Link>

            <Link
              href="/student/notifications"
              onClick={() => play("click")}
              aria-current={isNotifications ? "page" : undefined}
              aria-label={unreadCount > 0 ? `${t("notifications")} ${unreadText}` : t("notifications")}
              title={t("notifications")}
              className={`relative inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black tracking-wide transition ${
                isNotifications
                  ? "rbx-btn-gold"
                  : "text-[#1E3B63] hover:bg-white/65 hover:text-[#C77D00]"
              }`}
            >
              <Bell
                aria-hidden
                className={`size-4 ${isNotifications ? "text-[#4A2500]" : "text-[#F59E0B]"}`}
              />
              <span className="hidden xl:inline">{t("notifications")}</span>
              {unreadCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#FF2E63] px-1.5 py-0.5 text-[10px] font-black text-white shadow-sm">
                  {unreadText}
                </span>
              ) : null}
            </Link>
          </nav>

          {/* RIGHT: Coins Pill + Frosted Glass Player Profile XP Pill + Utility Caps */}
          <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Learning-Earned Coins Balance Pill -> Avatar Shop */}
            <Link
              href="/student/shop"
              onClick={() => play("click")}
              title={t("shop")}
              className="rbx-btn-gold inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-black sm:gap-1.5 sm:px-3"
            >
              <Coins aria-hidden className="size-3.5 text-[#78350F]" />
              <span>{formatNumber(coins, locale)}</span>
            </Link>
            {/* Upgraded Frosted Glass Player Profile & Shiny XP Bar Pill */}
            <Link
              href="/student/avatar"
              onClick={() => play("click")}
              title={studentName}
              className="rbx-btn-white hidden items-center gap-2.5 rounded-full py-1 pr-3 pl-1.5 xl:inline-flex"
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

            {/* Compact Level Chip (shown whenever the full profile pill is hidden) */}
            <div className="rbx-btn-gold inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-black xl:hidden">
              <Star aria-hidden className="size-3.5 fill-[#4A2500] text-[#4A2500]" />
              <span>{tHud("levelShort", { level: formatNumber(level, locale) })}</span>
            </div>

            {/* Frosted Segmented EN | বাংলা Pill (inline on sm+, in mobile popover on < sm) */}
            <div
              role="group"
              aria-label={tCommon("languageLabel")}
              className="rbx-track hidden items-center rounded-full p-0.5 sm:inline-flex"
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

            {/* Circular Glossy Sound Button (inline on sm+, in mobile popover on < sm) */}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? tHud("soundOff") : tHud("soundOn")}
              title={muted ? tHud("soundOff") : tHud("soundOn")}
              aria-pressed={!muted}
              className={`hidden size-9 items-center justify-center rounded-full transition sm:flex ${
                muted ? "rbx-btn-white text-[#64748B]" : "rbx-btn-play"
              }`}
            >
              {muted ? (
                <VolumeX aria-hidden className="size-4" />
              ) : (
                <Volume2 aria-hidden className="size-4" />
              )}
            </button>

            {/* Frosted Glass Sign Out Pill (inline on sm+, in mobile popover on < sm) */}
            <form action={signOutAction} className="hidden sm:block">
              <button
                type="submit"
                title={t("signOut")}
                className="rbx-btn-white inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-black hover:text-[#E0174D] sm:px-3.5"
              >
                <LogOut aria-hidden className="size-3.5 xl:hidden" />
                <span className="hidden xl:inline">{t("signOut")}</span>
              </button>
            </form>

            {/* Mobile (< sm) Compact Utilities Menu Button (>= 44x44px touch target) */}
            <button
              ref={mobileMenuTriggerRef}
              type="button"
              onClick={() => {
                play("click");
                setMobileMenuOpen((prev) => !prev);
              }}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuId}
              aria-label={mobileMenuOpen ? t("closeMenu") : t("openMenu")}
              className="rbx-btn-white inline-flex size-11 items-center justify-center rounded-full sm:hidden"
            >
              {mobileMenuOpen ? (
                <X aria-hidden className="size-5" />
              ) : (
                <Menu aria-hidden className="size-5" />
              )}
            </button>

            {/* Mobile (< sm) Utilities Popover: Language, Sound, Sign Out (>= 44px touch targets) */}
            {mobileMenuOpen ? (
              <div
                ref={mobileMenuRef}
                id={mobileMenuId}
                className="rbx-callout absolute top-full right-0 z-50 mt-2 w-60 space-y-2.5 rounded-3xl p-3 sm:hidden"
              >
                <div
                  role="group"
                  aria-label={tCommon("languageLabel")}
                  className="rbx-track grid grid-cols-2 gap-1 rounded-2xl p-1"
                >
                  {locales.map((item) => {
                    const active = item === locale;
                    return (
                      <form key={item} action={setLocaleAction.bind(null, item)}>
                        <button
                          type="submit"
                          lang={item}
                          aria-pressed={active}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex min-h-11 w-full items-center justify-center rounded-xl px-2 text-xs font-black transition ${
                            active
                              ? "rbx-btn-blue"
                              : "text-[#3B5980] hover:bg-white/60 hover:text-[#0F274A]"
                          }`}
                        >
                          {tCommon(item === "en" ? "english" : "bangla")}
                        </button>
                      </form>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    toggleMute();
                  }}
                  aria-pressed={!muted}
                  className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 text-xs font-black transition ${
                    muted ? "rbx-btn-white text-[#47648A]" : "rbx-btn-play"
                  }`}
                >
                  {muted ? (
                    <VolumeX aria-hidden className="size-4 shrink-0" />
                  ) : (
                    <Volume2 aria-hidden className="size-4 shrink-0" />
                  )}
                  <span className="truncate">{muted ? tHud("soundOff") : tHud("soundOn")}</span>
                </button>

                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="rbx-btn-white flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 text-xs font-black text-[#C21242]"
                  >
                    <LogOut aria-hidden className="size-4 shrink-0" />
                    <span>{t("signOut")}</span>
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom Arcade Nav Dock (6 compact items, safe on narrow phones) */}
      <nav
        aria-label={t("ariaLabel")}
        className="rbx-panel fixed inset-x-2 bottom-2 z-50 grid grid-cols-6 gap-1 rounded-2xl p-1 sm:inset-x-3 sm:bottom-3 sm:gap-1.5 sm:p-1.5 lg:hidden"
      >
        <Link
          href="/student"
          onClick={() => play("click")}
          aria-label={t("myAdventure")}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isAdventure ? "rbx-btn-blue" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Gamepad2 aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("myAdventure")}</span>
        </Link>
        <Link
          href="/student/community"
          onClick={() => play("click")}
          aria-label={t("myClass")}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isCommunity ? "rbx-btn-blue" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Users aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("myClass")}</span>
        </Link>
        <Link
          href="/student/avatar"
          onClick={() => play("click")}
          aria-label={t("avatar")}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isAvatar ? "rbx-btn-purple" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Palette aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("avatar")}</span>
        </Link>
        <Link
          href="/student/shop"
          onClick={() => play("click")}
          aria-label={t("shop")}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isShop ? "rbx-btn-play" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <ShoppingBag aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("shop")}</span>
        </Link>
        <Link
          href="/student/certificates"
          onClick={() => play("click")}
          aria-label={t("certificates")}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isCertificates ? "rbx-btn-gold" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Award aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("certificates")}</span>
        </Link>
        <Link
          href="/student/notifications"
          onClick={() => play("click")}
          aria-label={unreadCount > 0 ? `${t("notifications")} ${unreadText}` : t("notifications")}
          className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] leading-tight font-black transition sm:py-2 sm:text-[10px] ${
            isNotifications ? "rbx-btn-gold" : "text-[#47648A] hover:bg-[#EEF6FF]"
          }`}
        >
          <Bell aria-hidden className="size-4 shrink-0" />
          <span className="w-full truncate text-center">{t("notifications")}</span>
          {unreadCount > 0 ? (
            <span className="absolute top-0.5 right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-[#FF2E63] px-1 text-[9px] font-black text-white sm:top-1 sm:right-2">
              {unreadText}
            </span>
          ) : null}
        </Link>
      </nav>
    </>
  );
}

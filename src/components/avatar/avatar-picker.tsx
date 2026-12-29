"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Backpack,
  Box,
  Check,
  CheckCircle2,
  Dices,
  FlipHorizontal2,
  Hand,
  Headphones,
  Image as ImageIcon,
  Lock,
  Music,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Scissors,
  Shirt,
  Smile,
  Sparkles,
  Star,
  User,
  Wand2,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  AVATAR_SWATCH_COLORS,
  AvatarRenderer,
  BACKDROP_PALETTE,
} from "@/components/avatar/avatar-renderer";
import type { AvatarEmote } from "@/components/avatar/avatar-stage-3d";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { useGameSound } from "@/components/game/sound-provider";
import {
  AVATAR_CATALOG,
  getRequiredLevel,
  isItemUnlocked,
} from "@/db/seed-data/avatar-catalog";
import type { AppLocale } from "@/i18n/config";
import { formatNumber } from "@/lib/i18n";
import {
  AVATAR_PRESETS,
  type AvatarConfig,
} from "@/lib/validation/avatar";
import { updateAvatar } from "@/server/actions/avatar";

const AvatarStage3D = dynamic(
  () => import("@/components/avatar/avatar-stage-3d").then((m) => m.AvatarStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[310px] items-center justify-center sm:h-[340px]">
        <div className="size-10 animate-spin rounded-full border-4 border-white border-t-transparent" />
      </div>
    ),
  },
);

type WardrobeTab = "body" | "hair" | "outfit" | "gear" | "back" | "backdrop";

interface AvatarPickerProps {
  initialAvatar: AvatarConfig;
  studentName?: string;
  level?: number;
  ownedItemIds?: string[];
}

function isSameAvatar(a: AvatarConfig, b: AvatarConfig): boolean {
  return (
    a.skin === b.skin &&
    a.face === b.face &&
    a.hair === b.hair &&
    a.hairColor === b.hairColor &&
    a.outfit === b.outfit &&
    a.accessory === b.accessory &&
    a.backGear === b.backGear &&
    a.backdrop === b.backdrop
  );
}

const ALL_CATALOG_ITEMS: readonly string[] = [
  ...AVATAR_CATALOG.skins,
  ...AVATAR_CATALOG.faces,
  ...AVATAR_CATALOG.hairs,
  ...AVATAR_CATALOG.hairColors,
  ...AVATAR_CATALOG.outfits,
  ...AVATAR_CATALOG.accessories,
  ...AVATAR_CATALOG.backGears,
  ...AVATAR_CATALOG.backdrops,
];

/**
 * Expanded OG Roblox Avatar Studio & Multi-Layer Wardrobe Dressing Room.
 * - Left: Interactive 3D Blocky Character Stage (dynamic backdrop lighting, 180° Front/Back flip,
 *   3D/2D toggle, Wave/Jump/Spin/Dance emotes, live player badge card, Randomize, Reset, Save).
 * - Right: 1-Click Starter Presets + 6-Tab Wardrobe Locker (Body & Face, Hair & Colors,
 *   STEM Outfits, Head Gear, 3D Back Gear, and Studio Backdrops) with XP Level unlocks.
 */
export function AvatarPicker({
  initialAvatar,
  studentName = "",
  level = 1,
  ownedItemIds = [],
}: AvatarPickerProps) {
  const ownedSet = new Set(ownedItemIds);
  const canUseItem = (itemId: string | null | undefined) =>
    !itemId || isItemUnlocked(itemId, level) || ownedSet.has(itemId);
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentAvatar");
  const tHud = useTranslations("GameHud");
  const { play } = useGameSound();

  const [savedSnapshot, setSavedSnapshot] = useState<AvatarConfig>(initialAvatar);
  const [config, setConfig] = useState<AvatarConfig>(initialAvatar);
  const [activeTab, setActiveTab] = useState<WardrobeTab>("body");
  const [previewMode, setPreviewMode] = useState<"3d" | "2d">("3d");
  const [viewBack, setViewBack] = useState(false);
  const [emote, setEmote] = useState<AvatarEmote>("wave");
  const [emoteNonce, setEmoteNonce] = useState(0);
  const [saved, setSaved] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasChanges = !isSameAvatar(config, savedSnapshot);
  const unlockedCount = ALL_CATALOG_ITEMS.filter((id) => canUseItem(id)).length;
  const totalCount = ALL_CATALOG_ITEMS.length;
  const stageBackdrop = BACKDROP_PALETTE[config.backdrop] ?? BACKDROP_PALETTE.sky;

  function triggerEmote(next: AvatarEmote, sound: "pop" | "chirp" | "unlock" = "pop") {
    play(sound);
    setEmote(next);
    setEmoteNonce((n) => n + 1);
  }

  function handleTabChange(nextTab: WardrobeTab) {
    play("click");
    setActiveTab(nextTab);
    setLockNotice(null);
    // Automatically spin character to back view when browsing backpacks/wings/capes!
    if (nextTab === "back") {
      setViewBack(true);
    } else if (viewBack) {
      setViewBack(false);
    }
  }

  function updateField<K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) {
    if (typeof value === "string" && !canUseItem(value)) {
      play("wrong");
      setLockNotice(
        t("lockedNotice", { level: formatNumber(getRequiredLevel(value), locale) }),
      );
      return;
    }
    play("pop");
    setSaved(false);
    setError(null);
    setLockNotice(null);
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function applyPreset(presetConfig: AvatarConfig) {
    play("chirp");
    setConfig({ ...presetConfig });
    setSaved(false);
    setError(null);
    setLockNotice(null);
    setViewBack(false);
    triggerEmote("dance", "chirp");
  }

  function handleRandomize() {
    const pickUnlocked = <T extends string | null>(arr: readonly T[]): T => {
      const pool = arr.filter((item) => canUseItem(item));
      return pool[Math.floor(Math.random() * pool.length)];
    };

    setConfig({
      skin: pickUnlocked(AVATAR_CATALOG.skins),
      face: pickUnlocked(AVATAR_CATALOG.faces),
      hair: pickUnlocked(AVATAR_CATALOG.hairs),
      hairColor: pickUnlocked(AVATAR_CATALOG.hairColors),
      outfit: pickUnlocked(AVATAR_CATALOG.outfits),
      accessory: pickUnlocked([null, ...AVATAR_CATALOG.accessories]),
      backGear: pickUnlocked([null, ...AVATAR_CATALOG.backGears]),
      backdrop: pickUnlocked(AVATAR_CATALOG.backdrops),
    });
    setSaved(false);
    setError(null);
    setLockNotice(null);
    triggerEmote("spin", "chirp");
  }

  function handleReset() {
    play("click");
    setConfig(savedSnapshot);
    setSaved(false);
    setError(null);
    setLockNotice(null);
  }

  function handleSave() {
    setSaved(false);
    setError(null);
    setLockNotice(null);
    startTransition(async () => {
      const res = await updateAvatar(config);
      if (!res.ok) {
        play("wrong");
        setError(res.error === "lockedItem" ? t("lockedSaveError") : t("saveError"));
        return;
      }
      play("fanfare");
      setSavedSnapshot(config);
      setSaved(true);
      setConfettiTrigger((n) => n + 1);
      setEmote("jump");
      setEmoteNonce((n) => n + 1);
      router.refresh();
    });
  }

  const tabs: { id: WardrobeTab; label: string; icon: typeof Sparkles }[] = [
    { id: "body", label: t("tabBody"), icon: Smile },
    { id: "hair", label: t("tabHair"), icon: Scissors },
    { id: "outfit", label: t("tabOutfit"), icon: Shirt },
    { id: "gear", label: t("tabGear"), icon: Headphones },
    { id: "back", label: t("tabBack"), icon: Backpack },
    { id: "backdrop", label: t("tabBackdrop"), icon: ImageIcon },
  ];

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[368px_minmax(0,1fr)]">
      <ConfettiBurst trigger={confettiTrigger} />

      {/* =====================================================================
          LEFT COLUMN: OG ROBLOX 3D TURNTABLE DRESSING STUDIO
         ===================================================================== */}
      <aside className="rbx-panel min-w-0 overflow-hidden rounded-3xl lg:sticky lg:top-22">
        {/* Dynamic Studio Backdrop Window */}
        <div
          className={`relative overflow-hidden bg-gradient-to-b ${stageBackdrop.stageClass} px-4 pt-3.5 pb-4 transition-colors duration-300`}
        >
          {/* Decorative Studded Floor Glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-25"
            style={{
              backgroundImage: "radial-gradient(#FFFFFF 2px, transparent 2px)",
              backgroundSize: "18px 18px",
            }}
          />

          {/* Top Stage Controls: Unlocked Counter + Flip Back + 3D/2D Toggle */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-white/80 bg-white/90 px-2.5 py-0.5 text-[10px] font-black text-[#0F274A] shadow-xs">
              <Sparkles aria-hidden className="size-3 text-[#F59E0B]" />
              {t("unlockedCounter", {
                unlocked: formatNumber(unlockedCount, locale),
                total: formatNumber(totalCount, locale),
              })}
            </span>

            <div className="flex items-center gap-1.5">
              {previewMode === "3d" ? (
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    setViewBack((v) => !v);
                  }}
                  aria-pressed={viewBack}
                  title={t("flipViewTooltip")}
                  className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-[11px] font-black shadow-xs transition ${
                    viewBack
                      ? "border-white bg-[#8B3DFF] text-white"
                      : "border-white/80 bg-white/90 text-[#0F274A] hover:bg-white"
                  }`}
                >
                  <FlipHorizontal2 aria-hidden className="size-3" />
                  {viewBack ? t("viewFront") : t("viewBack")}
                </button>
              ) : null}

              <div className="rbx-track inline-flex items-center rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    setPreviewMode("3d");
                  }}
                  aria-pressed={previewMode === "3d"}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-black transition ${
                    previewMode === "3d"
                      ? "bg-[#0068B8] text-white shadow-xs"
                      : "text-[#47648A] hover:text-[#0F274A]"
                  }`}
                >
                  <Box aria-hidden className="size-3" />
                  {t("mode3d")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    setPreviewMode("2d");
                  }}
                  aria-pressed={previewMode === "2d"}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-black transition ${
                    previewMode === "2d"
                      ? "bg-[#0068B8] text-white shadow-xs"
                      : "text-[#47648A] hover:text-[#0F274A]"
                  }`}
                >
                  <User aria-hidden className="size-3" />
                  {t("mode2d")}
                </button>
              </div>
            </div>
          </div>

          {/* 3D Roblox R6 Character Stage OR 2D Portrait Stage */}
          {previewMode === "3d" ? (
            <div className="relative z-10 flex flex-col items-center">
              <AvatarStage3D
                config={config}
                emote={emote}
                emoteNonce={emoteNonce}
                viewBack={viewBack}
                className="h-[285px] w-full sm:h-[310px]"
              />
              <p
                role="note"
                data-testid="avatar-spin-hint"
                className="relative z-20 mt-2 inline-flex max-w-full items-center justify-center gap-1.5 rounded-full border border-white/25 bg-[#0F274A] px-3 py-1.5 text-center text-[11px] font-extrabold text-white shadow-sm sm:text-xs"
              >
                <Hand aria-hidden className="size-3.5 shrink-0 text-[#FFE552]" />
                <span>{t("dragToSpin")}</span>
              </p>
            </div>
          ) : (
            <div className="relative z-10 flex h-[305px] flex-col items-center justify-center sm:h-[335px]">
              <div className="rounded-full border-[5px] border-white bg-white/80 p-2 shadow-xl">
                <AvatarRenderer avatar={config} size="xl" />
              </div>
            </div>
          )}

          {/* 4-Emote Pose Action Bar */}
          {previewMode === "3d" ? (
            <div data-testid="avatar-emote-bar" className="relative z-20 mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => triggerEmote("wave", "pop")}
                className="rbx-btn-white inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-[11px] font-black"
              >
                <Hand aria-hidden className="size-3.5 text-[#0068B8]" />
                <span>{t("emoteWave")}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmote("jump", "unlock")}
                className="rbx-btn-white inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-[11px] font-black"
              >
                <Zap aria-hidden className="size-3.5 text-[#007547]" />
                <span>{t("emoteJump")}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmote("spin", "chirp")}
                className="rbx-btn-white inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-[11px] font-black"
              >
                <RefreshCw aria-hidden className="size-3.5 text-[#6D28D9]" />
                <span>{t("emoteSpin")}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmote("dance", "chirp")}
                className="rbx-btn-white inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-[11px] font-black"
              >
                <Music aria-hidden className="size-3.5 text-[#BE185D]" />
                <span>{t("emoteDance")}</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom Studio Control Deck */}
        <div className="space-y-3.5 p-4 sm:p-5">
          {/* Live In-Game Badge Preview Strip */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#DCEBFA] bg-[#F4F9FF] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <AvatarRenderer
                avatar={config}
                size="sm"
                className="border-2 border-[#00A2FF] bg-white"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-black tracking-wider text-[#0062A8] uppercase">
                  {t("playerCardLabel")}
                </p>
                <p className="truncate text-xs font-black text-[#0F274A]">
                  {studentName || t("heading")}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#FFE082] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-black text-[#B45309]">
              <Star aria-hidden className="size-3.5 fill-[#FFC400] text-[#F59E0B]" />
              {tHud("levelShort", { level: formatNumber(level, locale) })}
            </span>
          </div>

          {/* Primary Mega Roblox Green Save Button */}
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="rbx-btn-play inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black tracking-wide uppercase disabled:opacity-60"
          >
            <Save aria-hidden className="size-4" />
            {isPending ? t("saving") : t("saveButton")}
            {hasChanges && !isPending ? (
              <span
                aria-hidden
                className="size-2.5 rounded-full bg-[#FFE552] shadow-xs"
              />
            ) : null}
          </button>

          {/* Secondary Fun Controls: Randomize & Reset */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleRandomize}
              className="rbx-btn-purple inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black"
            >
              <Dices aria-hidden className="size-4" />
              {t("randomizeButton")}
            </button>
            <button
              type="button"
              disabled={!hasChanges}
              onClick={handleReset}
              className="rbx-btn-white inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black disabled:opacity-45"
            >
              <RotateCcw aria-hidden className="size-3.5" />
              {t("resetButton")}
            </button>
          </div>

          {/* Status Feedback */}
          {saved ? (
            <p
              role="status"
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#86F7C7] bg-[#E6FAF2] px-3 py-2 text-xs font-black text-[#007547]"
            >
              <CheckCircle2 aria-hidden className="size-4" />
              {t("savedNotice")}
            </p>
          ) : lockNotice ? (
            <p
              role="status"
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-center text-xs font-black text-[#B45309]"
            >
              <Lock aria-hidden className="size-3.5 shrink-0" />
              {lockNotice}
            </p>
          ) : hasChanges ? (
            <p className="text-center text-[11px] font-extrabold text-[#9A5B00]">
              {t("unsavedNote")}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl border-2 border-[#FFADC3] bg-[#FFF0F4] px-3 py-2 text-center text-xs font-black text-[#C21242]"
            >
              {error}
            </p>
          ) : null}
        </div>
      </aside>

      {/* =====================================================================
          RIGHT COLUMN: PRESETS + 6-TAB OG ROBLOX WARDROBE LOCKER
         ===================================================================== */}
      <div className="rbx-panel min-w-0 space-y-5 rounded-3xl p-4 sm:p-6">
        {/* 1-Click Starter Character Presets */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#7C3AED]">
              <Wand2 aria-hidden className="size-4" />
            </span>
            <h2 className="text-xs font-black tracking-wide text-[#0F274A] uppercase">
              {t("presetsHeading")}
            </h2>
          </div>

          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {AVATAR_PRESETS.map((preset) => {
              const active = isSameAvatar(config, preset.config);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.config)}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border-2 px-3 py-1.5 text-left transition active:translate-y-0.5 ${
                    active
                      ? "border-[#8B3DFF] bg-[#F5F0FF] shadow-[0_3px_0_#5B21B6]"
                      : "border-[#DCEBFA] bg-white shadow-[0_3px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#A78BFA]"
                  }`}
                >
                  <AvatarRenderer avatar={preset.config} size="sm" />
                  <span className="text-xs font-black whitespace-nowrap text-[#0F274A]">
                    {t(`presets.${preset.id}`)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 6-Category Wardrobe Tab Bar */}
        <div
          role="tablist"
          aria-label={t("heading")}
          className="rbx-track no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5"
        >
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(id)}
                className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black whitespace-nowrap transition sm:flex-1 ${
                  active
                    ? "rbx-btn-blue"
                    : "text-[#274772] hover:bg-white/80 hover:text-[#0F274A]"
                }`}
              >
                <Icon aria-hidden className="size-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ===================================================================
            TAB 1: BODY COLOR BRICKS (10) & EXPRESSIONS (8)
           =================================================================== */}
        {activeTab === "body" ? (
          <div className="space-y-6">
            {/* Skin Tone Brick Palette */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-[#FFF1C2] text-[#9A5B00]">
                  <Palette aria-hidden className="size-4" />
                </span>
                <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                  {t("skinHeading")}
                </h2>
              </div>

              <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-5">
                {AVATAR_CATALOG.skins.map((skin) => {
                  const isEquipped = config.skin === skin;
                  const unlocked = canUseItem(skin);
                  const reqLv = getRequiredLevel(skin);

                  return (
                    <button
                      key={skin}
                      type="button"
                      aria-pressed={isEquipped}
                      onClick={() => updateField("skin", skin)}
                      className={`group relative flex h-16 flex-col items-center justify-center rounded-2xl border-[3px] transition active:translate-y-0.5 ${
                        !unlocked
                          ? "border-slate-300 bg-slate-100"
                          : isEquipped
                            ? "border-[#00A2FF] shadow-[0_4px_0_#0062B0] ring-4 ring-[#00A2FF]/25"
                            : "border-white shadow-[0_4px_0_#C5D9EE] hover:-translate-y-0.5 hover:border-[#7DD3FC]"
                      }`}
                      style={{ backgroundColor: AVATAR_SWATCH_COLORS.skins[skin] }}
                    >
                      <span
                        aria-hidden
                        className="size-5 rounded-full border-2 border-white/45 bg-white/25 shadow-inner"
                      />
                      <span className="mt-0.5 rounded bg-black/70 px-1.5 text-[9px] font-black text-white">
                        {t(`skins.${skin}`)}
                      </span>
                      {!unlocked ? (
                        <span className="absolute -top-2 -right-1.5 inline-flex items-center gap-0.5 rounded-full border border-white bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white shadow-xs">
                          <Lock aria-hidden className="size-2.5" />
                          {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                        </span>
                      ) : isEquipped ? (
                        <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full border-2 border-white bg-[#007547] text-white shadow-sm">
                          <Check aria-hidden className="size-3.5 stroke-[3.5]" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Expressions / Faces Grid */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-[#FCE7F3] text-[#BE185D]">
                  <Smile aria-hidden className="size-4" />
                </span>
                <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                  {t("faceHeading")}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {AVATAR_CATALOG.faces.map((face) => {
                  const isEquipped = config.face === face;
                  const unlocked = canUseItem(face);
                  const reqLv = getRequiredLevel(face);

                  return (
                    <button
                      key={face}
                      type="button"
                      aria-pressed={isEquipped}
                      onClick={() => updateField("face", face)}
                      className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                        !unlocked
                          ? "border-slate-300 bg-slate-100"
                          : isEquipped
                            ? "border-[#EC4899] bg-[#FDF2F8] shadow-[0_4px_0_#BE185D]"
                            : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#F9A8D4]"
                      }`}
                    >
                      {!unlocked ? (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white">
                          <Lock aria-hidden className="size-2.5" />
                          {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                        </span>
                      ) : isEquipped ? (
                        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-[#007547] text-white">
                          <Check aria-hidden className="size-3 stroke-[3.5]" />
                        </span>
                      ) : null}
                      <AvatarRenderer
                        avatar={{ ...config, face }}
                        size="md"
                        className="border-2 border-[#DCEBFA] bg-[#F4F9FF]"
                      />
                      <span className="mt-2 text-xs font-black text-[#0F274A]">
                        {t(`faces.${face}`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : null}

        {/* ===================================================================
            TAB 2: HAIR COLORS (10) & HAIRSTYLES / HIJAB (10)
           =================================================================== */}
        {activeTab === "hair" ? (
          <div className="space-y-6">
            {/* Hair / Scarf Color Swatches */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#7C3AED]">
                  <Palette aria-hidden className="size-4" />
                </span>
                <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                  {t("hairColorHeading")}
                </h2>
              </div>

              <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-10">
                {AVATAR_CATALOG.hairColors.map((color) => {
                  const isEquipped = config.hairColor === color;
                  const unlocked = canUseItem(color);
                  const reqLv = getRequiredLevel(color);

                  return (
                    <button
                      key={color}
                      type="button"
                      title={t(`hairColors.${color}`)}
                      aria-label={t(`hairColors.${color}`)}
                      aria-pressed={isEquipped}
                      onClick={() => updateField("hairColor", color)}
                      className={`relative flex h-11 items-center justify-center rounded-xl border-[2.5px] transition active:translate-y-0.5 ${
                        !unlocked
                          ? "border-slate-300 bg-slate-100"
                          : isEquipped
                            ? "border-[#00A2FF] shadow-[0_3px_0_#0062B0] ring-3 ring-[#00A2FF]/30"
                            : "border-white shadow-[0_3px_0_#C5D9EE] hover:-translate-y-0.5"
                      }`}
                      style={{ backgroundColor: AVATAR_SWATCH_COLORS.hairColors[color] }}
                    >
                      {!unlocked ? (
                        <span className="flex size-5 items-center justify-center rounded-full bg-[#B45309] text-white shadow-xs">
                          <Lock aria-hidden className="size-3" />
                          <span className="sr-only">{tHud("levelShort", { level: formatNumber(reqLv, locale) })}</span>
                        </span>
                      ) : isEquipped ? (
                        <Check aria-hidden className="size-4 stroke-[3.5] text-white drop-shadow-xs" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 10 Hairstyles Grid */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0062A8]">
                  <Scissors aria-hidden className="size-4" />
                </span>
                <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                  {t("hairHeading")}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {AVATAR_CATALOG.hairs.map((hair) => {
                  const isEquipped = config.hair === hair;
                  return (
                    <button
                      key={hair}
                      type="button"
                      aria-pressed={isEquipped}
                      onClick={() => updateField("hair", hair)}
                      className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                        isEquipped
                          ? "border-[#00A2FF] bg-[#EDF7FF] shadow-[0_4px_0_#0062B0]"
                          : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#6BC4FF]"
                      }`}
                    >
                      {isEquipped ? (
                        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-[#007547] text-white">
                          <Check aria-hidden className="size-3 stroke-[3.5]" />
                        </span>
                      ) : null}
                      <AvatarRenderer
                        avatar={{ ...config, hair }}
                        size="md"
                        className="border-2 border-[#DCEBFA] bg-[#F4F9FF]"
                      />
                      <span className="mt-2 text-xs font-black text-[#0F274A]">
                        {t(`hairs.${hair}`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : null}

        {/* ===================================================================
            TAB 3: STEM OUTFITS (10)
           =================================================================== */}
        {activeTab === "outfit" ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-xl bg-[#EDE2FF] text-[#5B16C9]">
                <Shirt aria-hidden className="size-4" />
              </span>
              <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                {t("outfitHeading")}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {AVATAR_CATALOG.outfits.map((outfit) => {
                const isEquipped = config.outfit === outfit;
                const unlocked = canUseItem(outfit);
                const reqLv = getRequiredLevel(outfit);

                return (
                  <button
                    key={outfit}
                    type="button"
                    aria-pressed={isEquipped}
                    onClick={() => updateField("outfit", outfit)}
                    className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                      !unlocked
                        ? "border-slate-300 bg-slate-100"
                        : isEquipped
                          ? "border-[#8B3DFF] bg-[#F7F1FF] shadow-[0_4px_0_#4F16AD]"
                          : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#C49BFF]"
                    }`}
                  >
                    {!unlocked ? (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white">
                        <Lock aria-hidden className="size-2.5" />
                        {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                      </span>
                    ) : isEquipped ? (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#007547] px-2 py-0.5 text-[9px] font-black text-white uppercase">
                        <Check aria-hidden className="size-2.5 stroke-[3.5]" />
                        {t("equippedBadge")}
                      </span>
                    ) : null}
                    <AvatarRenderer
                      avatar={{ ...config, outfit }}
                      size="md"
                      className="border-2 border-[#DCEBFA] bg-[#F4F9FF]"
                    />
                    <span className="mt-2 inline-flex max-w-full items-center gap-1.5 text-xs font-black text-[#0F274A]">
                      <span
                        aria-hidden
                        className="size-3 shrink-0 rounded-full border border-slate-300"
                        style={{ backgroundColor: AVATAR_SWATCH_COLORS.outfits[outfit] }}
                      />
                      <span className="truncate">{t(`outfits.${outfit}`)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ===================================================================
            TAB 4: HEAD & FACE GEAR (None + 9)
           =================================================================== */}
        {activeTab === "gear" ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-xl bg-[#E6FAF2] text-[#007547]">
                <Headphones aria-hidden className="size-4" />
              </span>
              <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                {t("accessoryHeading")}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {([null, ...AVATAR_CATALOG.accessories] as const).map((acc) => {
                const isEquipped = config.accessory === acc;
                const key = acc ?? "none";
                const unlocked = canUseItem(acc);
                const reqLv = getRequiredLevel(acc);

                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isEquipped}
                    onClick={() => updateField("accessory", acc)}
                    className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                      !unlocked
                        ? "border-slate-300 bg-slate-100"
                        : isEquipped
                          ? "border-[#00B06F] bg-[#E6FAF2] shadow-[0_4px_0_#007547]"
                          : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#6EE7B7]"
                    }`}
                  >
                    {!unlocked ? (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white">
                        <Lock aria-hidden className="size-2.5" />
                        {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                      </span>
                    ) : isEquipped ? (
                      <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-[#007547] text-white">
                        <Check aria-hidden className="size-3 stroke-[3.5]" />
                      </span>
                    ) : null}
                    <AvatarRenderer
                      avatar={{ ...config, accessory: acc }}
                      size="md"
                      className="border-2 border-[#DCEBFA] bg-[#F4F9FF]"
                    />
                    <span className="mt-2 text-xs font-black text-[#0F274A]">
                      {acc ? t(`accessories.${acc}`) : t("accessories.none")}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ===================================================================
            TAB 5: 3D BACK GEAR & STEM PROPS (None + 6)
           =================================================================== */}
        {activeTab === "back" ? (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                  <Backpack aria-hidden className="size-4" />
                </span>
                <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                  {t("backGearHeading")}
                </h2>
              </div>
              <span className="text-[11px] font-bold text-[#47648A]">
                {t("backGearHint")}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {([null, ...AVATAR_CATALOG.backGears] as const).map((gear) => {
                const isEquipped = config.backGear === gear;
                const key = gear ?? "none";
                const unlocked = canUseItem(gear);
                const reqLv = getRequiredLevel(gear);

                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isEquipped}
                    onClick={() => updateField("backGear", gear)}
                    className={`relative flex flex-col items-center rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                      !unlocked
                        ? "border-slate-300 bg-slate-100"
                        : isEquipped
                          ? "border-[#F59E0B] bg-[#FFFBEB] shadow-[0_4px_0_#B45309]"
                          : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#FCD34D]"
                    }`}
                  >
                    {!unlocked ? (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white">
                        <Lock aria-hidden className="size-2.5" />
                        {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                      </span>
                    ) : isEquipped ? (
                      <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-[#007547] text-white">
                        <Check aria-hidden className="size-3 stroke-[3.5]" />
                      </span>
                    ) : null}
                    <AvatarRenderer
                      avatar={{ ...config, backGear: gear }}
                      size="md"
                      className="border-2 border-[#DCEBFA] bg-[#F4F9FF]"
                    />
                    <span className="mt-2 text-xs font-black text-[#0F274A]">
                      {gear ? t(`backGears.${gear}`) : t("backGears.none")}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ===================================================================
            TAB 6: PORTRAIT & STUDIO BACKDROPS (8)
           =================================================================== */}
        {activeTab === "backdrop" ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0369A1]">
                <ImageIcon aria-hidden className="size-4" />
              </span>
              <h2 className="text-sm font-black tracking-wide text-[#0F274A] uppercase">
                {t("backdropHeading")}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {AVATAR_CATALOG.backdrops.map((bgKey) => {
                const isEquipped = config.backdrop === bgKey;
                const unlocked = canUseItem(bgKey);
                const reqLv = getRequiredLevel(bgKey);
                const bgStyle = BACKDROP_PALETTE[bgKey];

                return (
                  <button
                    key={bgKey}
                    type="button"
                    aria-pressed={isEquipped}
                    onClick={() => updateField("backdrop", bgKey)}
                    className={`relative flex flex-col items-center overflow-hidden rounded-2xl border-[2.5px] p-3 text-center transition active:translate-y-0.5 ${
                      !unlocked
                        ? "border-slate-300 bg-slate-100"
                        : isEquipped
                          ? "border-[#00A2FF] bg-[#EDF7FF] shadow-[0_4px_0_#0062B0]"
                          : "border-[#DCEBFA] bg-white shadow-[0_4px_0_#C7DDF3] hover:-translate-y-0.5 hover:border-[#7DD3FC]"
                    }`}
                  >
                    {!unlocked ? (
                      <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-[#B45309] px-1.5 py-0.5 text-[9px] font-black text-white">
                        <Lock aria-hidden className="size-2.5" />
                        {tHud("levelShort", { level: formatNumber(reqLv, locale) })}
                      </span>
                    ) : isEquipped ? (
                      <span className="absolute top-2 right-2 z-10 flex size-5 items-center justify-center rounded-full bg-[#007547] text-white">
                        <Check aria-hidden className="size-3 stroke-[3.5]" />
                      </span>
                    ) : null}
                    <div
                      className={`flex w-full items-center justify-center rounded-xl bg-gradient-to-b ${bgStyle.stageClass} py-2.5`}
                    >
                      <AvatarRenderer
                        avatar={{ ...config, backdrop: bgKey }}
                        size="md"
                        className="border-2 border-white shadow-sm"
                      />
                    </div>
                    <span className="mt-2 text-xs font-black text-[#0F274A]">
                      {t(`backdrops.${bgKey}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

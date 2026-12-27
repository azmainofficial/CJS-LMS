"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Coins,
  Gift,
  Palette,
  ShoppingBag,
  Sparkles,
  Star,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import { ConfettiBurst } from "@/components/game/confetti-burst";
import { useGameSound } from "@/components/game/sound-provider";
import type { AppLocale } from "@/i18n/config";
import type { ShopCategory } from "@/lib/economy";
import { formatNumber } from "@/lib/i18n";
import type { AvatarConfig } from "@/lib/validation/avatar";
import { purchaseAvatarItem } from "@/server/actions/economy";

export interface ShopCardData {
  id: string;
  category: ShopCategory;
  price: number;
  unlockLevel: number;
  owned: boolean;
  ownedSource: "purchase" | "gift" | "level" | null;
}

interface AvatarShopClientProps {
  initialCoins: number;
  studentAvatar: AvatarConfig;
  items: ShopCardData[];
  missionRewardCoins: number;
  firstTryQuizCoins: number;
}

function previewWithItem(base: AvatarConfig, item: ShopCardData): AvatarConfig {
  if (item.category === "skin") return { ...base, skin: item.id as AvatarConfig["skin"] };
  if (item.category === "face") return { ...base, face: item.id as AvatarConfig["face"] };
  if (item.category === "hairColor")
    return { ...base, hairColor: item.id as AvatarConfig["hairColor"] };
  if (item.category === "outfit") return { ...base, outfit: item.id as AvatarConfig["outfit"] };
  if (item.category === "accessory")
    return { ...base, accessory: item.id as AvatarConfig["accessory"] };
  if (item.category === "backGear")
    return { ...base, backGear: item.id as AvatarConfig["backGear"] };
  return { ...base, backdrop: item.id as AvatarConfig["backdrop"] };
}

function avatarTranslationKey(category: ShopCategory, id: string): string {
  if (category === "skin") return `skins.${id}`;
  if (category === "face") return `faces.${id}`;
  if (category === "hairColor") return `hairColors.${id}`;
  if (category === "outfit") return `outfits.${id}`;
  if (category === "accessory") return `accessories.${id}`;
  if (category === "backGear") return `backGears.${id}`;
  return `backdrops.${id}`;
}

export function AvatarShopClient({
  initialCoins,
  studentAvatar,
  items,
  missionRewardCoins,
  firstTryQuizCoins,
}: AvatarShopClientProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("StudentShop");
  const tAv = useTranslations("StudentAvatar");
  const { play } = useGameSound();

  const [coins, setCoins] = useState(initialCoins);
  const [ownedMap, setOwnedMap] = useState<Map<string, "purchase" | "gift" | "level">>(
    () =>
      new Map(
        items
          .filter((i) => i.owned && i.ownedSource)
          .map((i) => [i.id, i.ownedSource!]),
      ),
  );
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confetti, setConfetti] = useState(0);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleBuy(item: ShopCardData) {
    setNotice(null);
    setBuyingId(item.id);
    startTransition(async () => {
      const res = await purchaseAvatarItem(item.id);
      setBuyingId(null);
      if (!res.ok) {
        play("wrong");
        setNotice({ kind: "err", text: t(`errors.${res.error}`) });
        return;
      }
      play("fanfare");
      setCoins(res.remainingCoins);
      setOwnedMap((prev) => new Map(prev).set(item.id, "purchase"));
      setConfetti((c) => c + 1);
      setNotice({
        kind: "ok",
        text: t("purchasedNotice", {
          item: tAv(avatarTranslationKey(item.category, item.id)),
        }),
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <ConfettiBurst trigger={confetti} />

      {/* Balance & How-to-Earn Strip */}
      <div className="rbx-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[#FFF3C4] text-[#D97706] shadow-inner">
            <Coins aria-hidden className="size-6" />
          </span>
          <div>
            <p className="text-[11px] font-black tracking-wider text-[#B45309] uppercase">
              {t("balanceLabel")}
            </p>
            <p className="text-2xl font-black text-[#0F274A]">
              {formatNumber(coins, locale)} {t("coinsUnit")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#3B5980]">
          <span className="rounded-full border border-[#DCEBFA] bg-white/85 px-3 py-1.5">
            {t("earnMissionTip", { coins: formatNumber(missionRewardCoins, locale) })}
          </span>
          <span className="rounded-full border border-[#DCEBFA] bg-white/85 px-3 py-1.5">
            {t("earnQuizTip", { coins: formatNumber(firstTryQuizCoins, locale) })}
          </span>
          <Link
            href="/student/avatar"
            className="rbx-btn-purple inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black"
          >
            <Palette aria-hidden className="size-3.5" />
            {t("openStudio")}
          </Link>
        </div>
      </div>

      {notice ? (
        <p
          role={notice.kind === "err" ? "alert" : "status"}
          className={
            notice.kind === "ok"
              ? "flex items-center justify-center gap-2 rounded-2xl border-2 border-[#86F7C7] bg-[#E6FAF2] px-4 py-3 text-xs font-black text-[#007547]"
              : "rounded-2xl border-2 border-[#FFADC3] bg-[#FFF0F4] px-4 py-3 text-center text-xs font-black text-[#C21242]"
          }
        >
          {notice.kind === "ok" ? <Sparkles aria-hidden className="size-4" /> : null}
          {notice.text}
        </p>
      ) : null}

      {/* Shop Items Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const source = ownedMap.get(item.id) ?? null;
          const isOwned = source !== null;
          const canAfford = coins >= item.price;
          const isBuying = isPending && buyingId === item.id;
          const label = tAv(avatarTranslationKey(item.category, item.id));

          return (
            <article
              key={item.id}
              className="rbx-panel flex flex-col justify-between rounded-3xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[10px] font-black text-[#0077CC] uppercase">
                    {t(`categories.${item.category}`)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8DB] px-2.5 py-0.5 text-[10px] font-black text-[#B45309]">
                    <Star aria-hidden className="size-3 fill-[#FFC400] text-[#F59E0B]" />
                    {t("levelUnlockHint", { level: formatNumber(item.unlockLevel, locale) })}
                  </span>
                </div>

                <div className="mt-4 flex flex-col items-center">
                  <AvatarRenderer
                    avatar={previewWithItem(studentAvatar, item)}
                    size="lg"
                    className="border-4 border-white bg-[#F4F9FF] shadow-md"
                  />
                  <h2 className="mt-3 text-base font-black text-[#0F274A]">{label}</h2>
                </div>
              </div>

              <div className="mt-5">
                {isOwned ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#86F7C7] bg-[#E6FAF2] px-3.5 py-2.5 text-xs font-black text-[#007547]">
                    <span className="inline-flex items-center gap-1.5">
                      {source === "gift" ? (
                        <Gift aria-hidden className="size-4 text-[#8B3DFF]" />
                      ) : (
                        <CheckCircle2 aria-hidden className="size-4" />
                      )}
                      {source === "gift"
                        ? t("giftedBadge")
                        : source === "level"
                          ? t("unlockedByLevelBadge")
                          : t("ownedBadge")}
                    </span>
                    <Link
                      href="/student/avatar"
                      className="text-[#0077CC] underline hover:no-underline"
                    >
                      {t("wearNow")}
                    </Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isPending || !canAfford}
                    onClick={() => handleBuy(item)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-black uppercase transition ${
                      canAfford
                        ? "rbx-btn-play"
                        : "cursor-not-allowed border-2 border-[#DCEBFA] bg-white/70 text-[#64748B]"
                    }`}
                  >
                    <ShoppingBag aria-hidden className="size-4" />
                    {isBuying
                      ? t("buying")
                      : canAfford
                        ? t("buyForCoins", { price: formatNumber(item.price, locale) })
                        : t("needMoreCoins", {
                            missing: formatNumber(item.price - coins, locale),
                          })}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Coins, Gift, Sparkles, Unlock, UserX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/config";
import { SHOP_ITEMS, type ShopCategory } from "@/lib/economy";
import { pick } from "@/lib/i18n";
import { markAbsent } from "@/server/actions/attendance";
import { grantTeacherAward } from "@/server/actions/economy";
import { awardBadge } from "@/server/actions/rewards";
import { manualUnlockMission } from "@/server/actions/submissions";

interface RosterActionsProps {
  batchId: string;
  studentId: string;
  nextLockedMission: { id: string; position: number; titleEn: string; titleBn: string } | null;
  teacherBadges: { id: string; titleEn: string; titleBn: string }[];
  isAbsentToday: boolean;
}

function itemLabelKey(category: ShopCategory, id: string): string {
  if (category === "skin") return `skins.${id}`;
  if (category === "face") return `faces.${id}`;
  if (category === "hairColor") return `hairColors.${id}`;
  if (category === "outfit") return `outfits.${id}`;
  if (category === "accessory") return `accessories.${id}`;
  if (category === "backGear") return `backGears.${id}`;
  return `backdrops.${id}`;
}

export function RosterActions({
  batchId,
  studentId,
  nextLockedMission,
  teacherBadges,
  isAbsentToday,
}: RosterActionsProps) {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations("TeacherBatch");
  const tAv = useTranslations("StudentAvatar");

  const [activePanel, setActivePanel] = useState<"none" | "badge" | "reward">("none");
  const [selectedBadgeId, setSelectedBadgeId] = useState(teacherBadges[0]?.id ?? "");
  const [rewardKind, setRewardKind] = useState<"coins" | "xp" | "gift">("coins");
  const [rewardAmount, setRewardAmount] = useState("5");
  const [giftItemId, setGiftItemId] = useState(SHOP_ITEMS[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleUnlock() {
    if (!nextLockedMission) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await manualUnlockMission({
        studentId,
        missionId: nextLockedMission.id,
      });
      setFeedback(res.ok ? t("unlockedNotice") : t("actionFailed"));
      if (res.ok) router.refresh();
    });
  }

  function handleMarkAbsent() {
    setFeedback(null);
    startTransition(async () => {
      const res = await markAbsent({ batchId, studentId });
      setFeedback(res.ok ? t("markedAbsentNotice") : t("actionFailed"));
      if (res.ok) router.refresh();
    });
  }

  function handleAwardBadge(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedBadgeId) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await awardBadge({
        studentId,
        badgeId: selectedBadgeId,
        note,
      });
      if (!res.ok) {
        setFeedback(t("actionFailed"));
        return;
      }
      setFeedback(res.alreadyHadBadge ? t("badgeAlreadyOwned") : t("badgeAwardedNotice"));
      setNote("");
      setActivePanel("none");
      router.refresh();
    });
  }

  function handleTeacherReward(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await grantTeacherAward({
        studentId,
        kind: rewardKind,
        amount: rewardKind === "gift" ? undefined : Number(rewardAmount),
        itemId: rewardKind === "gift" ? giftItemId : undefined,
        note,
      });
      if (!res.ok) {
        setFeedback(
          res.error === "alreadyOwned"
            ? t("giftAlreadyOwned")
            : res.error === "amountTooHigh"
              ? t("awardAmountTooHigh")
              : t("actionFailed"),
        );
        return;
      }
      setFeedback(
        rewardKind === "gift"
          ? t("giftSentNotice")
          : rewardKind === "xp"
            ? t("xpAwardedNotice")
            : t("coinsAwardedNotice"),
      );
      setNote("");
      setActivePanel("none");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {nextLockedMission ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={handleUnlock}
            className="h-7 rounded-xl px-2.5 text-xs"
          >
            <Unlock aria-hidden className="size-3" />
            {t("manualUnlockButton", { number: nextLockedMission.position })}
          </Button>
        ) : null}

        {teacherBadges.length > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => setActivePanel((p) => (p === "badge" ? "none" : "badge"))}
            className="h-7 rounded-xl px-2.5 text-xs"
          >
            <Award aria-hidden className="size-3 text-amber-600" />
            {t("awardBadgeButton")}
          </Button>
        ) : null}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => setActivePanel((p) => (p === "reward" ? "none" : "reward"))}
          className="h-7 rounded-xl px-2.5 text-xs"
        >
          <Gift aria-hidden className="size-3 text-violet-600" />
          {t("bonusGiftButton")}
        </Button>

        {!isAbsentToday ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={handleMarkAbsent}
            className="h-7 rounded-xl px-2.5 text-xs text-muted-foreground hover:text-destructive"
          >
            <UserX aria-hidden className="size-3" />
            {t("markAbsentToday")}
          </Button>
        ) : null}
      </div>

      {activePanel === "badge" ? (
        <form
          onSubmit={handleAwardBadge}
          className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/40 p-2.5"
        >
          <select
            value={selectedBadgeId}
            onChange={(e) => setSelectedBadgeId(e.target.value)}
            className="h-8 rounded-lg border bg-background px-2 text-xs"
          >
            {teacherBadges.map((b) => (
              <option key={b.id} value={b.id}>
                {pick(locale, { en: b.titleEn, bn: b.titleBn })}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("badgeNotePlaceholder")}
            className="h-8 min-w-[140px] flex-1 rounded-lg border bg-background px-2.5 text-xs"
          />
          <Button type="submit" size="sm" disabled={isPending} className="h-8 rounded-lg text-xs">
            {t("sendBadge")}
          </Button>
        </form>
      ) : null}

      {activePanel === "reward" ? (
        <form
          onSubmit={handleTeacherReward}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-200 bg-violet-50/50 p-2.5"
        >
          <select
            value={rewardKind}
            onChange={(e) => {
              const next = e.target.value as "coins" | "xp" | "gift";
              setRewardKind(next);
              if (next === "coins") setRewardAmount("5");
              if (next === "xp") setRewardAmount("20");
            }}
            className="h-8 rounded-lg border bg-white px-2 text-xs font-semibold"
          >
            <option value="coins">{t("awardTypeCoins")}</option>
            <option value="xp">{t("awardTypeXp")}</option>
            <option value="gift">{t("awardTypeGift")}</option>
          </select>

          {rewardKind === "gift" ? (
            <select
              value={giftItemId}
              onChange={(e) => setGiftItemId(e.target.value)}
              className="h-8 rounded-lg border bg-white px-2 text-xs"
            >
              {SHOP_ITEMS.map((item) => (
                <option key={item.id} value={item.id}>
                  {tAv(itemLabelKey(item.category, item.id))}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              min={1}
              max={rewardKind === "xp" ? 500 : 200}
              value={rewardAmount}
              onChange={(e) => setRewardAmount(e.target.value)}
              className="h-8 w-20 rounded-lg border bg-white px-2 text-xs font-semibold"
            />
          )}

          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("badgeNotePlaceholder")}
            className="h-8 min-w-[130px] flex-1 rounded-lg border bg-white px-2.5 text-xs"
          />

          <Button type="submit" size="sm" disabled={isPending} className="h-8 rounded-lg text-xs">
            {rewardKind === "coins" ? (
              <Coins aria-hidden className="size-3.5" />
            ) : rewardKind === "xp" ? (
              <Sparkles aria-hidden className="size-3.5" />
            ) : (
              <Gift aria-hidden className="size-3.5" />
            )}
            {t("sendReward")}
          </Button>
        </form>
      ) : null}

      {feedback ? (
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
          <CheckCircle2 aria-hidden className="size-3" />
          {feedback}
        </p>
      ) : null}
    </div>
  );
}

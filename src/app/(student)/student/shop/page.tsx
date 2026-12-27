import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AvatarShopClient } from "@/components/avatar/avatar-shop-client";
import { getDb } from "@/db";
import { studentAvatarItems } from "@/db/schema";
import { requireRole } from "@/lib/dal";
import { SHOP_ITEMS, getShopItemPrice } from "@/lib/economy";
import { getEconomySettings } from "@/lib/economy-store";
import { progressToNextLevel } from "@/lib/levels";
import { normalizeAvatar } from "@/lib/validation/avatar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StudentShop");
  return { title: t("metaTitle") };
}

export default async function StudentShopPage() {
  const student = await requireRole("student");
  const t = await getTranslations("StudentShop");
  const db = getDb();

  const [settings, ownedRows] = await Promise.all([
    getEconomySettings(),
    db
      .select({
        itemId: studentAvatarItems.itemId,
        source: studentAvatarItems.source,
      })
      .from(studentAvatarItems)
      .where(eq(studentAvatarItems.studentId, student.id)),
  ]);

  const ownedById = new Map(ownedRows.map((r) => [r.itemId, r.source]));
  const { level } = progressToNextLevel(student.xp);

  const items = SHOP_ITEMS.map((item) => {
    const dbSource = ownedById.get(item.id) ?? null;
    const unlockedByLevel = level >= item.unlockLevel;
    return {
      id: item.id,
      category: item.category,
      price: getShopItemPrice(settings, item.id),
      unlockLevel: item.unlockLevel,
      owned: Boolean(dbSource || unlockedByLevel),
      ownedSource: dbSource ?? (unlockedByLevel ? ("level" as const) : null),
    };
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pt-5 pb-28 lg:pb-10">
      <div className="rbx-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/student"
              className="rbx-btn-white inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black"
            >
              <ArrowLeft aria-hidden className="size-3.5 text-[#00A2FF]" />
              {t("backToDashboard")}
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF2] px-2.5 py-0.5 text-[11px] font-black text-[#007547] uppercase">
              <ShoppingBag aria-hidden className="size-3" />
              {t("learningOnlyBadge")}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
            {t("heading")}
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-[#47648A] sm:text-sm">
            {t("subtitle")}
          </p>
        </div>
      </div>

      <AvatarShopClient
        initialCoins={student.coins}
        studentAvatar={normalizeAvatar(student.avatar)}
        items={items}
        missionRewardCoins={settings.missionApprovedCoins}
        firstTryQuizCoins={settings.firstTryQuizCoins}
      />
    </div>
  );
}

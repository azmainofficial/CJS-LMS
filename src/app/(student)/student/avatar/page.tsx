import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles, Star } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarPicker } from "@/components/avatar/avatar-picker";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { getOwnedAvatarItemIds } from "@/lib/economy-store";
import { formatNumber } from "@/lib/i18n";
import { progressToNextLevel } from "@/lib/levels";
import { normalizeAvatar } from "@/lib/validation/avatar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StudentAvatar");
  return { title: t("metaTitle") };
}

export default async function StudentAvatarPage() {
  const student = await requireRole("student");
  const locale = (await getLocale()) as AppLocale;
  const [t, tHud] = await Promise.all([
    getTranslations("StudentAvatar"),
    getTranslations("GameHud"),
  ]);
  const prog = progressToNextLevel(student.xp);
  const ownedItemIds = Array.from(await getOwnedAvatarItemIds(student.id));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pt-5 pb-28 lg:pb-10">
      {/* Sleek OG Roblox Studio Header Strip */}
      <div className="rbx-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/student"
              className="rbx-btn-white inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black"
            >
              <ArrowLeft aria-hidden className="size-3.5 text-[#0068B8]" />
              {t("backToDashboard")}
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-black text-[#0062A8] uppercase">
              <Sparkles aria-hidden className="size-3 text-[#F59E0B]" />
              {t("previewNote")}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
            {t("heading")}
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-[#47648A] sm:text-sm">
            {t("subtitle")}
          </p>
        </div>

        {/* Live XP Level Pill showing unlock tier */}
        <div className="flex items-center gap-2 rounded-2xl border-2 border-[#FFE082] bg-[#FFFBEB] px-3.5 py-2 shadow-2xs">
          <Star aria-hidden className="size-5 fill-[#FFC400] text-[#F59E0B]" />
          <div>
            <p className="text-xs font-black text-[#92400E]">
              {tHud("levelShort", { level: formatNumber(prog.level, locale) })} •{" "}
              {formatNumber(student.xp, locale)} XP
            </p>
            <p className="text-[11px] font-bold text-[#B45309]">
              {t("xpUnlockBanner")}
            </p>
          </div>
        </div>
      </div>

      <AvatarPicker
        initialAvatar={normalizeAvatar(student.avatar)}
        studentName={student.displayName || student.email.split("@")[0]}
        level={prog.level}
        ownedItemIds={ownedItemIds}
      />
    </div>
  );
}

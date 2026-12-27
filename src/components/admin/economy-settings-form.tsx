"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Coins, Save, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SHOP_ITEMS,
  type EconomySettings,
  type ShopCategory,
} from "@/lib/economy";
import { updateEconomySettings } from "@/server/actions/economy";

function itemLabelKey(category: ShopCategory, id: string): string {
  if (category === "skin") return `skins.${id}`;
  if (category === "face") return `faces.${id}`;
  if (category === "hairColor") return `hairColors.${id}`;
  if (category === "outfit") return `outfits.${id}`;
  if (category === "accessory") return `accessories.${id}`;
  if (category === "backGear") return `backGears.${id}`;
  return `backdrops.${id}`;
}

export function EconomySettingsForm({ initial }: { initial: EconomySettings }) {
  const router = useRouter();
  const t = useTranslations("AdminSettings");
  const tAv = useTranslations("StudentAvatar");

  const [form, setForm] = useState<EconomySettings>(initial);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const res = await updateEconomySettings(form);
      if (!res.ok) {
        setNotice({ kind: "err", text: t("saveError") });
        return;
      }
      setNotice({ kind: "ok", text: t("savedNotice") });
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {notice ? (
        <p
          role={notice.kind === "err" ? "alert" : "status"}
          className={
            notice.kind === "ok"
              ? "flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
              : "rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          }
        >
          {notice.kind === "ok" ? <CheckCircle2 aria-hidden className="size-4" /> : null}
          {notice.text}
        </p>
      ) : null}

      {/* Learning Coin Rates */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Coins aria-hidden className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">{t("ratesHeading")}</h2>
            <p className="text-xs text-slate-500">{t("ratesSubtitle")}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              {t("missionApprovedCoinsLabel")}
            </span>
            <input
              type="number"
              min={0}
              max={500}
              value={form.missionApprovedCoins}
              onChange={(e) =>
                setForm((p) => ({ ...p, missionApprovedCoins: Number(e.target.value) }))
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-violet-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              {t("firstTryQuizCoinsLabel")}
            </span>
            <input
              type="number"
              min={0}
              max={200}
              value={form.firstTryQuizCoins}
              onChange={(e) =>
                setForm((p) => ({ ...p, firstTryQuizCoins: Number(e.target.value) }))
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-violet-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              {t("teacherAwardMaxCoinsLabel")}
            </span>
            <input
              type="number"
              min={1}
              max={200}
              value={form.teacherAwardMaxCoins}
              onChange={(e) =>
                setForm((p) => ({ ...p, teacherAwardMaxCoins: Number(e.target.value) }))
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-violet-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              {t("teacherBonusMaxXpLabel")}
            </span>
            <input
              type="number"
              min={5}
              max={500}
              value={form.teacherBonusMaxXp}
              onChange={(e) =>
                setForm((p) => ({ ...p, teacherBonusMaxXp: Number(e.target.value) }))
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-violet-500"
            />
          </label>
        </div>
      </section>

      {/* Avatar Shop Item Prices */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <ShoppingBag aria-hidden className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">{t("shopPricesHeading")}</h2>
            <p className="text-xs text-slate-500">{t("shopPricesSubtitle")}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {SHOP_ITEMS.map((item) => (
            <label
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
            >
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900">
                  {tAv(itemLabelKey(item.category, item.id))}
                </span>
                <span className="text-[11px] text-slate-400">Lv. {item.unlockLevel}</span>
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.itemPrices[item.id] ?? item.defaultPrice}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    itemPrices: { ...p.itemPrices, [item.id]: Number(e.target.value) },
                  }))
                }
                className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-right text-xs font-bold text-slate-900 outline-none focus:border-violet-500"
              />
            </label>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-violet-700 disabled:opacity-50"
        >
          <Save aria-hidden className="size-4" />
          {isPending ? t("saving") : t("saveButton")}
        </button>
      </div>
    </form>
  );
}

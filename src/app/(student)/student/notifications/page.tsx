import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/server/actions/notifications";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StudentNotifications");
  return { title: t("metaTitle") };
}

export default async function StudentNotificationsPage() {
  const student = await requireRole("student");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("StudentNotifications");

  const rows = await getDb()
    .select()
    .from(notifications)
    .where(eq(notifications.userId, student.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  const hasUnread = rows.some((r) => r.readAt === null);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-6 pb-24 lg:pb-10">
      <div className="game-card-3d flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5 sm:p-6">
        <div>
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#009B85] hover:underline"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backToDashboard")}
          </Link>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[#1B1F3B]">
            {t("heading")}
          </h1>
        </div>
        {hasUnread ? (
          <form action={markAllNotificationsRead}>
            <button type="submit" className="game-btn-3d game-btn-emerald px-4 py-2 text-xs">
              <CheckCheck aria-hidden className="size-4" />
              {t("markAllRead")}
            </button>
          </form>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <section className="game-card-3d rounded-3xl p-8 text-center">
          <Bell aria-hidden className="mx-auto size-12 text-[#7C2A90]/60" />
          <h2 className="mt-3 text-base font-black text-[#1B1F3B]">{t("emptyTitle")}</h2>
          <p className="mt-1 text-sm font-medium text-[#525B7A]">{t("emptySubtitle")}</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {rows.map((n) => {
            const missionTitle = pick(locale, {
              en: n.data.missionTitleEn ?? "",
              bn: n.data.missionTitleBn ?? "",
            });
            const badgeTitle = pick(locale, {
              en: n.data.badgeTitleEn ?? "",
              bn: n.data.badgeTitleBn ?? "",
            });
            const xp = formatNumber(Number(n.data.xpAwarded ?? 0), locale);
            const coinAmt = formatNumber(Number(n.data.amount ?? 0), locale);

            const message =
              n.type === "submission_approved"
                ? t("types.submission_approved", { title: missionTitle, xp })
                : n.type === "mission_unlocked"
                  ? t("types.mission_unlocked", { title: missionTitle })
                  : n.type === "revision_requested"
                    ? t("types.revision_requested", { title: missionTitle })
                    : n.type === "coins_awarded"
                      ? t("types.coins_awarded", { amount: coinAmt })
                      : n.type === "item_gifted"
                        ? t("types.item_gifted")
                        : t("types.badge_awarded", { title: badgeTitle });

            return (
              <li
                key={n.id}
                className={
                  n.readAt
                    ? "game-card-3d flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 opacity-80"
                    : "game-card-3d flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[#009B85]/50 bg-[#EBFFF9] p-4"
                }
              >
                <div className="min-w-0">
                  <p className="text-sm font-black text-[#1B1F3B]">{message}</p>
                  <p className="mt-1 text-xs font-semibold text-[#525B7A]">
                    {formatDate(n.createdAt, locale)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {n.data.missionId ? (
                    <Link
                      href={`/student/missions/${n.data.missionId}`}
                      className="game-btn-3d game-btn-primary px-3.5 py-1.5 text-xs"
                    >
                      {t("openMission")}
                    </Link>
                  ) : null}
                  {!n.readAt ? (
                    <form action={markNotificationRead.bind(null, n.id)}>
                      <button
                        type="submit"
                        className="rounded-xl border-2 border-[#DCE7F7] bg-white px-3 py-1.5 text-xs font-bold text-[#525B7A] transition hover:border-[#009B85] hover:text-[#009B85]"
                      >
                        {t("markRead")}
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

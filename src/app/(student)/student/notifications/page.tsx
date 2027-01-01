import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Bell, CheckCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import {
  EmptyStateCard,
  SectionHeader,
  SurfaceCard,
  TactileButton,
  tactileButtonClasses,
} from "@/components/fieldbook";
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
    <div className="cj-canvas flex-1">
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-6 pb-24 lg:pb-10">
        <SurfaceCard tone="fieldbook" padding="md">
          <SectionHeader
            title={t("heading")}
            backLink={{ href: "/student", label: t("backToDashboard") }}
            action={
              hasUnread ? (
                <form action={markAllNotificationsRead}>
                  <TactileButton type="submit" variant="teal" size="sm">
                    <CheckCheck aria-hidden className="size-4" />
                    <span>{t("markAllRead")}</span>
                  </TactileButton>
                </form>
              ) : null
            }
          />
        </SurfaceCard>

        {rows.length === 0 ? (
          <EmptyStateCard
            icon={<Bell className="size-7" />}
            title={t("emptyTitle")}
            description={t("emptySubtitle")}
          />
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
                <SurfaceCard
                  as="li"
                  key={n.id}
                  tone={n.readAt ? "fieldbook" : "highlight"}
                  padding="sm"
                  className={
                    n.readAt
                      ? "flex flex-wrap items-center justify-between gap-3 rounded-2xl opacity-85"
                      : "flex flex-wrap items-center justify-between gap-3 rounded-2xl"
                  }
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2.5">
                      {!n.readAt ? (
                        <span
                          aria-hidden
                          className="mt-1.5 size-2.5 shrink-0 rounded-full bg-[var(--brand-teal)]"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-extrabold text-[var(--ink-primary)]">
                          {message}
                        </p>
                        <p className="cj-tabular mt-1 text-xs font-semibold text-[var(--ink-secondary)]">
                          {formatDate(n.createdAt, locale)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {n.data.missionId ? (
                      <Link
                        href={`/student/missions/${n.data.missionId}`}
                        className={tactileButtonClasses({ variant: "cobalt", size: "sm" })}
                      >
                        {t("openMission")}
                      </Link>
                    ) : null}
                    {!n.readAt ? (
                      <form action={markNotificationRead.bind(null, n.id)}>
                        <TactileButton type="submit" variant="surface" size="sm">
                          {t("markRead")}
                        </TactileButton>
                      </form>
                    ) : null}
                  </div>
                </SurfaceCard>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

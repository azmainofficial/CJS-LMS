import type { Metadata } from "next";
import Link from "next/link";
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  ne,
  or,
} from "drizzle-orm";
import {
  ArrowLeft,
  Crown,
  Lock,
  Medal,
  MessageCircle,
  Sparkles,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import {
  CommunityFeed,
  type CommunityFeedItem,
} from "@/components/social/community-feed";
import { getDb } from "@/db";
import {
  batches,
  courses,
  enrollments,
  missions,
  studentMissionState,
  studentReactions,
  users,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import {
  emptyStickerCounts,
  isReactionSticker,
  progressPercent,
  sliceBatchLeaderboard,
  type ReactionStickerKey,
} from "@/lib/social";
import {
  getBatchSocialSettings,
  getBatchTeamGoalsWithProgress,
  getBatchWeeklyLeaderboardRows,
  syncTeamGoalsForBatch,
} from "@/lib/social-server";

const FEED_WINDOW_DAYS = 14;
const FEED_LIMIT = 15;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Community");
  return { title: t("metaTitle") };
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) return "bg-[#FFE066] text-[#6B4200]";
  if (rank === 2) return "bg-[#E2E8F0] text-[#475569]";
  if (rank === 3) return "bg-[#FBC9A5] text-[#7C3A12]";
  return "bg-[#EAF6FF] text-[#0077CC]";
}

export default async function StudentCommunityPage() {
  const student = await requireRole("student");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("Community");
  const db = getDb();

  const [enrollment] = await db
    .select({
      batchId: enrollments.batchId,
      batchName: batches.name,
      courseId: batches.courseId,
      courseTitleEn: courses.titleEn,
      courseTitleBn: courses.titleBn,
      createdAt: enrollments.createdAt,
    })
    .from(enrollments)
    .innerJoin(batches, eq(batches.id, enrollments.batchId))
    .innerJoin(courses, eq(courses.id, batches.courseId))
    .where(and(eq(enrollments.studentId, student.id), isNull(enrollments.removedAt)))
    .orderBy(desc(enrollments.createdAt))
    .limit(1);

  const header = (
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
            <Users aria-hidden className="size-3" />
            {t("badge")}
          </span>
        </div>
        <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#0F274A] sm:text-3xl">
          {t("heading")}
        </h1>
        <p className="mt-0.5 max-w-2xl text-xs font-semibold text-[#47648A] sm:text-sm">
          {t("subtitle")}
        </p>
      </div>
    </div>
  );

  if (!enrollment) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pt-5 pb-28 lg:pb-10">
        {header}
        <section className="rbx-panel rounded-3xl p-8 text-center sm:p-10">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#EAF6FF] text-[#0088EB]">
            <Users aria-hidden className="size-8" />
          </div>
          <h2 className="mt-4 text-lg font-black text-[#0F274A]">{t("noBatchTitle")}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm font-medium text-[#47648A]">
            {t("noBatchSubtitle")}
          </p>
        </section>
      </div>
    );
  }

  const batchId = enrollment.batchId;
  const courseId = enrollment.courseId;
  const now = new Date();
  const feedWindowStart = new Date(now.getTime() - FEED_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const feedQuery = db
    .select({
      studentId: studentMissionState.studentId,
      missionId: studentMissionState.missionId,
      completedAt: studentMissionState.completedAt,
      missionPosition: missions.position,
      missionTitleEn: missions.titleEn,
      missionTitleBn: missions.titleBn,
      classmateDisplayName: users.displayName,
      classmateName: users.name,
      classmateAvatar: users.avatar,
    })
    .from(studentMissionState)
    .innerJoin(missions, eq(missions.id, studentMissionState.missionId))
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.studentId, studentMissionState.studentId),
        eq(enrollments.batchId, batchId),
        isNull(enrollments.removedAt),
      ),
    )
    .innerJoin(users, eq(users.id, studentMissionState.studentId))
    .where(
      and(
        eq(missions.courseId, courseId),
        eq(missions.status, "published"),
        eq(studentMissionState.status, "completed"),
        gte(studentMissionState.completedAt, feedWindowStart),
        ne(studentMissionState.studentId, student.id),
        eq(users.isActive, true),
      ),
    )
    .orderBy(desc(studentMissionState.completedAt))
    .limit(FEED_LIMIT);

  // Lazily mark reached team goals complete before reading them.
  await syncTeamGoalsForBatch(db, batchId, now);

  const [settings, goals, feedRowsRaw] = await Promise.all([
    getBatchSocialSettings(batchId, db),
    getBatchTeamGoalsWithProgress(batchId, db),
    feedQuery,
  ]);

  const feedRows = feedRowsRaw.flatMap((row) =>
    row.completedAt ? [{ ...row, completedAt: row.completedAt }] : [],
  );

  const reactionAggByKey = new Map<
    string,
    { counts: Record<ReactionStickerKey, number>; mySticker: ReactionStickerKey | null }
  >();
  for (const row of feedRows) {
    const key = `${row.studentId}:${row.missionId}`;
    if (!reactionAggByKey.has(key)) {
      reactionAggByKey.set(key, { counts: emptyStickerCounts(), mySticker: null });
    }
  }

  if (settings.reactionsEnabled && feedRows.length > 0) {
    const pairConditions = feedRows.map((row) =>
      and(
        eq(studentReactions.toStudentId, row.studentId),
        eq(studentReactions.missionId, row.missionId),
      ),
    );
    const pairFilter =
      pairConditions.length === 1 ? pairConditions[0] : or(...pairConditions);

    const reactionRows = await db
      .select({
        fromStudentId: studentReactions.fromStudentId,
        toStudentId: studentReactions.toStudentId,
        missionId: studentReactions.missionId,
        sticker: studentReactions.sticker,
      })
      .from(studentReactions)
      .where(and(eq(studentReactions.batchId, batchId), pairFilter));

    for (const reaction of reactionRows) {
      if (!isReactionSticker(reaction.sticker)) continue;
      const key = `${reaction.toStudentId}:${reaction.missionId}`;
      const agg = reactionAggByKey.get(key);
      if (!agg) continue;
      agg.counts[reaction.sticker] += 1;
      if (reaction.fromStudentId === student.id) {
        agg.mySticker = reaction.sticker;
      }
    }
  }

  const feedItems: CommunityFeedItem[] = feedRows.map((row) => {
    const key = `${row.studentId}:${row.missionId}`;
    const agg = reactionAggByKey.get(key);
    const classmateName =
      (row.classmateDisplayName || row.classmateName || "").trim() || t("fallbackName");
    return {
      key,
      studentId: row.studentId,
      missionId: row.missionId,
      studentName: classmateName,
      studentAvatar: row.classmateAvatar,
      missionTitle: pick(locale, {
        en: row.missionTitleEn,
        bn: row.missionTitleBn,
      }),
      chapterLabel: t("chapterBadge", {
        number: formatNumber(row.missionPosition, locale),
      }),
      dateLabel: t("completedOn", {
        date: formatDate(row.completedAt, locale),
      }),
      counts: agg?.counts ?? emptyStickerCounts(),
      mySticker: agg?.mySticker ?? null,
    };
  });

  const leaderboardEnabled = settings.leaderboardEnabled;
  let leaderboardTop: Array<{
    studentId: string;
    weeklyXp: number;
    rank: number;
    name: string;
    avatar: Partial<typeof student.avatar> | null;
    isMe: boolean;
  }> = [];
  let ownRank: { rank: number; weeklyXp: number; inTop: boolean } | null = null;

  if (leaderboardEnabled) {
    const rows = await getBatchWeeklyLeaderboardRows(batchId, now, db);
    const { top, own } = sliceBatchLeaderboard(rows, student.id, 5);
    const topIds = top.map((row) => row.studentId);
    const topUsers =
      topIds.length > 0
        ? await db
            .select({
              id: users.id,
              displayName: users.displayName,
              name: users.name,
              avatar: users.avatar,
            })
            .from(users)
            .where(inArray(users.id, topIds))
        : [];
    const userById = new Map(topUsers.map((user) => [user.id, user]));

    leaderboardTop = top.map((row) => {
      const isMe = row.studentId === student.id;
      const display = isMe ? student : userById.get(row.studentId);
      const displayName = display
        ? (display.displayName || display.name || "").trim()
        : "";
      return {
        ...row,
        name: displayName || (isMe ? t("youBadge") : t("fallbackName")),
        avatar: display?.avatar ?? null,
        isMe,
      };
    });
    ownRank = own
      ? { rank: own.rank, weeklyXp: own.weeklyXp, inTop: own.inTop }
      : null;
  }

  const activeGoals = goals.filter((goal) => !goal.completedAt);
  const completedGoals = goals.filter((goal) => goal.completedAt).slice(0, 3);
  const courseTitle = pick(locale, {
    en: enrollment.courseTitleEn,
    bn: enrollment.courseTitleBn,
  });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-5 pb-28 lg:pb-10">
      {header}

      <div className="rbx-pill flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-black text-[#0F274A]">
          <Users aria-hidden className="size-4 text-[#0088EB]" />
          <span>{enrollment.batchName}</span>
        </div>
        <span className="text-[11px] font-bold text-[#47648A]">{courseTitle}</span>
      </div>

      <section className="space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#E6FAF2] text-[#00875A]">
            <Target aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-[#0F274A]">{t("teamGoalsTitle")}</h2>
            <p className="text-xs font-semibold text-[#47648A]">{t("teamGoalsSubtitle")}</p>
          </div>
        </div>

        {goals.length === 0 ? (
          <div className="rbx-panel rounded-3xl px-5 py-6 text-center text-sm font-semibold text-[#47648A]">
            {t("goalsEmpty")}
          </div>
        ) : (
          <div className="space-y-3">
            {activeGoals.map((goal) => {
              const title = pick(locale, { en: goal.titleEn, bn: goal.titleBn });
              const pct = progressPercent(goal.progress, goal.targetChapters);
              const remaining = Math.max(0, goal.targetChapters - goal.progress);
              return (
                <article key={goal.id} className="rbx-panel rounded-3xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-black text-[#0F274A]">{title}</h3>
                      <p className="mt-0.5 text-xs font-bold text-[#47648A]">
                        {t("goalProgress", {
                          done: formatNumber(goal.progress, locale),
                          target: formatNumber(goal.targetChapters, locale),
                        })}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6FF] px-2.5 py-1 text-[11px] font-black text-[#0077CC]">
                      <Sparkles aria-hidden className="size-3" />
                      {remaining > 0
                        ? t("goalRemaining", {
                            remaining: formatNumber(remaining, locale),
                          })
                        : t("goalCompletedBadge")}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={t("teamGoalsTitle")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    className="mt-3 h-3 overflow-hidden rounded-full bg-[#D9ECFF]"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00A2FF] to-[#00D084]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </article>
              );
            })}

            {completedGoals.map((goal) => {
              const title = pick(locale, { en: goal.titleEn, bn: goal.titleBn });
              return (
                <article
                  key={goal.id}
                  className="rbx-panel rounded-3xl border-[#9CF2D0] bg-gradient-to-br from-[#EFFFF8]/90 to-[#DFF9FF]/85 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#00B87C] text-white shadow-sm">
                        <Trophy aria-hidden className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-black text-[#0F274A]">{title}</h3>
                          <span className="rounded-full bg-[#00B87C]/15 px-2 py-0.5 text-[10px] font-black text-[#007547] uppercase">
                            {t("goalCompletedBadge")}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[#1D6B55]">
                          {t("goalCompletedCheer")}
                          {goal.completedAt
                            ? ` · ${t("goalCompletedOn", {
                                date: formatDate(goal.completedAt, locale),
                              })}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-[#007547]">
                      {t("goalProgress", {
                        done: formatNumber(goal.progress, locale),
                        target: formatNumber(goal.targetChapters, locale),
                      })}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4D6] text-[#B26A00]">
            <Crown aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-[#0F274A]">{t("leaderboardTitle")}</h2>
            <p className="text-xs font-semibold text-[#47648A]">
              {t("leaderboardSubtitle")}
            </p>
          </div>
        </div>

        {!leaderboardEnabled ? (
          <div className="rbx-panel flex items-center gap-3 rounded-3xl px-5 py-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF6FF] text-[#47648A]">
              <Lock aria-hidden className="size-5" />
            </span>
            <div>
              <h3 className="text-sm font-black text-[#0F274A]">
                {t("leaderboardOffTitle")}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-[#47648A]">
                {t("leaderboardOffNote")}
              </p>
            </div>
          </div>
        ) : (
          <div className="rbx-panel space-y-4 rounded-3xl p-5">
            {leaderboardTop.length === 0 ? (
              <p className="py-2 text-center text-sm font-semibold text-[#47648A]">
                {t("leaderboardEmpty")}
              </p>
            ) : (
              <ol className="space-y-2">
                {leaderboardTop.map((row) => (
                  <li
                    key={row.studentId}
                    className={
                      row.isMe
                        ? "flex items-center gap-3 rounded-2xl border-2 border-[#7DD3FC] bg-[#EAF6FF]/80 px-3 py-2.5"
                        : "flex items-center gap-3 rounded-2xl bg-white/70 px-3 py-2.5"
                    }
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${rankBadgeClass(row.rank)}`}
                    >
                      {formatNumber(row.rank, locale)}
                    </span>
                    <AvatarRenderer avatar={row.avatar} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-black text-[#0F274A]">
                        <span className="truncate">{row.name}</span>
                        {row.isMe ? (
                          <span className="rounded-full bg-[#00A2FF] px-2 py-0.5 text-[10px] font-black text-white">
                            {t("youBadge")}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-black text-[#0077CC]">
                      {t("weeklyXp", { xp: formatNumber(row.weeklyXp, locale) })}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {ownRank ? (
              <div className="rounded-2xl border border-[#BFE3FF] bg-[#F4FAFF]/90 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-black tracking-wide text-[#47648A] uppercase">
                      {t("yourRankTitle")}
                    </p>
                    <p className="text-sm font-black text-[#0F274A]">
                      {t("yourRankValue", { rank: formatNumber(ownRank.rank, locale) })}
                    </p>
                  </div>
                  {ownRank.inTop ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4D6] px-2.5 py-1 text-[11px] font-black text-[#9A5B00]">
                      <Medal aria-hidden className="size-3.5" />
                      {t("inTopBadge")}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs font-medium text-[#47648A]">
                  {t("yourWeeklyXp", { xp: formatNumber(ownRank.weeklyXp, locale) })}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#47648A]">
              <span>{t("topFiveNote")}</span>
              <span>{t("leaderboardWeekNote")}</span>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F3E8FF] text-[#7C2A90]">
            <MessageCircle aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-[#0F274A]">{t("feedTitle")}</h2>
            <p className="text-xs font-semibold text-[#47648A]">{t("feedSubtitle")}</p>
          </div>
        </div>

        {!settings.reactionsEnabled ? (
          <p className="rbx-pill rounded-2xl px-4 py-3 text-xs font-semibold text-[#47648A]">
            {t("reactionsOffNote")}
          </p>
        ) : null}

        <CommunityFeed
          batchId={batchId}
          reactionsEnabled={settings.reactionsEnabled}
          initialItems={feedItems}
        />
      </section>
    </div>
  );
}

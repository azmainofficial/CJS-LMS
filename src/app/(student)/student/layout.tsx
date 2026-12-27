import type { ReactNode } from "react";
import { and, eq, isNull, sql } from "drizzle-orm";
import { StudentGameTopBar } from "@/components/game/student-game-topbar";
import { getDb } from "@/db";
import { notifications, studentBadges, studentMissionState } from "@/db/schema";
import { requireRole } from "@/lib/dal";
import { progressToNextLevel } from "@/lib/levels";

/**
 * Unified full-viewport Student Game Client Shell:
 * - Single dark-slate & brass metallic Game Top Bar (Logo, Avatar/Lv/XP/Stars console,
 *   My Adventure / Avatar / Updates tabs, EN/BN switcher, Sound toggle, Sign Out).
 * - Child routes (`/student` & `/student/courses/[slug]`) expand edge-to-edge across the
 *   entire sky-world viewport, while inner pages (`/missions`, `/avatar`, `/notifications`)
 *   render cleanly on the bright sunlit sky backdrop.
 */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("student");
  const db = getDb();
  const prog = progressToNextLevel(user.xp);

  const [[unreadRow], [completedRow], [badgesRow]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(studentMissionState)
      .where(
        and(
          eq(studentMissionState.studentId, user.id),
          eq(studentMissionState.status, "completed"),
        ),
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(studentBadges)
      .where(eq(studentBadges.studentId, user.id)),
  ]);

  return (
    <div className="rbx-sky-stage relative flex min-h-screen flex-1 flex-col text-foreground">
      <StudentGameTopBar
        studentName={user.displayName || user.email.split("@")[0]}
        avatar={user.avatar}
        level={prog.level}
        xp={user.xp}
        coins={user.coins}
        nextLevelXp={prog.next}
        xpProgressPercent={prog.percent}
        completedStars={completedRow?.count ?? 0}
        earnedBadgesCount={badgesRow?.count ?? 0}
        unreadCount={unreadRow?.count ?? 0}
      />

      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

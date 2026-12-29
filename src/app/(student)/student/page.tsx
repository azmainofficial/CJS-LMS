import type { Metadata } from "next";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import {
  StudentWorldClient,
  type ClientCourseWorld,
} from "@/components/game/student-world-client";
import { getDb } from "@/db";
import {
  badges,
  batches,
  courses,
  enrollments,
  missions,
  studentBadges,
  studentMissionState,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { pick } from "@/lib/i18n";
import { applyDueMissionSchedulesForStudent } from "@/lib/schedules";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("RoleHome");
  return { title: t("studentMetaTitle") };
}

export default async function StudentDashboardPage() {
  const user = await requireRole("student");
  await applyDueMissionSchedulesForStudent(user.id);
  const locale = (await getLocale()) as AppLocale;
  const db = getDb();

  const enrolledBatches = await db
    .select({
      courseId: courses.id,
      slug: courses.slug,
      titleEn: courses.titleEn,
      titleBn: courses.titleBn,
      descriptionEn: courses.descriptionEn,
      descriptionBn: courses.descriptionBn,
      regionNameEn: courses.regionNameEn,
      regionNameBn: courses.regionNameBn,
      themeKey: courses.themeKey,
      sortOrder: courses.sortOrder,
    })
    .from(enrollments)
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .innerJoin(courses, eq(batches.courseId, courses.id))
    .where(and(eq(enrollments.studentId, user.id), isNull(enrollments.removedAt)))
    .orderBy(asc(courses.sortOrder), asc(courses.titleEn));

  const uniqueCourses = Array.from(
    new Map(enrolledBatches.map((row) => [row.courseId, row])).values(),
  );
  const courseIds = uniqueCourses.map((c) => c.courseId);

  const publishedMissions =
    courseIds.length > 0
      ? await db
          .select({
            id: missions.id,
            courseId: missions.courseId,
            position: missions.position,
            titleEn: missions.titleEn,
            titleBn: missions.titleBn,
            physicalTaskEn: missions.physicalTaskEn,
            physicalTaskBn: missions.physicalTaskBn,
            xpReward: missions.xpReward,
          })
          .from(missions)
          .where(and(inArray(missions.courseId, courseIds), eq(missions.status, "published")))
          .orderBy(asc(missions.position))
      : [];

  const states =
    publishedMissions.length > 0
      ? await db
          .select({
            missionId: studentMissionState.missionId,
            status: studentMissionState.status,
          })
          .from(studentMissionState)
          .where(
            and(
              eq(studentMissionState.studentId, user.id),
              inArray(
                studentMissionState.missionId,
                publishedMissions.map((m) => m.id),
              ),
            ),
          )
      : [];

  const statusByMission = new Map(states.map((s) => [s.missionId, s.status]));

  const nextAvailable = publishedMissions.find(
    (m) => statusByMission.get(m.id) === "available",
  );

  const [earnedBadges, allActiveBadges] = await Promise.all([
    db
      .select({
        id: studentBadges.id,
        badgeId: studentBadges.badgeId,
        titleEn: badges.titleEn,
        titleBn: badges.titleBn,
        descriptionEn: badges.descriptionEn,
        descriptionBn: badges.descriptionBn,
        note: studentBadges.note,
        awardedAt: studentBadges.awardedAt,
      })
      .from(studentBadges)
      .innerJoin(badges, eq(studentBadges.badgeId, badges.id))
      .where(eq(studentBadges.studentId, user.id))
      .orderBy(desc(studentBadges.awardedAt)),
    db
      .select({
        id: badges.id,
        titleEn: badges.titleEn,
        titleBn: badges.titleBn,
        descriptionEn: badges.descriptionEn,
        descriptionBn: badges.descriptionBn,
      })
      .from(badges)
      .where(eq(badges.isActive, true))
      .orderBy(asc(badges.sortOrder), asc(badges.code)),
  ]);

  const earnedBadgeIds = new Set(earnedBadges.map((b) => b.badgeId));

  const regions: ClientCourseWorld[] = uniqueCourses.map((course) => ({
    courseId: course.courseId,
    slug: course.slug,
    title: pick(locale, { en: course.titleEn, bn: course.titleBn }),
    regionName: pick(locale, { en: course.regionNameEn, bn: course.regionNameBn }),
    description: pick(locale, { en: course.descriptionEn, bn: course.descriptionBn }),
    themeKey: course.themeKey,
    stops: publishedMissions
      .filter((m) => m.courseId === course.courseId)
      .map((m) => ({
        id: m.id,
        position: m.position,
        title: pick(locale, { en: m.titleEn, bn: m.titleBn }),
        subtitle: pick(locale, { en: m.physicalTaskEn, bn: m.physicalTaskBn }),
        xpReward: m.xpReward,
        status: statusByMission.get(m.id) ?? "locked",
      })),
  }));

  return (
    <StudentWorldClient
      studentAvatar={user.avatar}
      regions={regions}
      initialCourseId={nextAvailable?.courseId ?? regions[0]?.courseId}
      badges={earnedBadges.map((b) => ({
        id: b.id,
        title: pick(locale, { en: b.titleEn, bn: b.titleBn }),
        description:
          b.note || pick(locale, { en: b.descriptionEn, bn: b.descriptionBn }),
        awardedAt: b.awardedAt.toISOString(),
      }))}
      upcomingBadges={allActiveBadges
        .filter((b) => !earnedBadgeIds.has(b.id))
        .map((b) => ({
          id: b.id,
          title: pick(locale, { en: b.titleEn, bn: b.titleBn }),
          description: pick(locale, { en: b.descriptionEn, bn: b.descriptionBn }),
        }))}
    />
  );
}

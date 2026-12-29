import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { StudentWorldClient } from "@/components/game/student-world-client";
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

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StoryMap");
  return { title: t("metaTitle") };
}

export default async function StudentCourseMapPage({ params }: PageProps) {
  const { slug } = await params;
  const student = await requireRole("student");
  const locale = (await getLocale()) as AppLocale;
  const db = getDb();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.slug, slug))
    .limit(1);
  if (!course) notFound();

  // Verify the student has an active enrollment in a batch of this course.
  const [enrollment] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .innerJoin(batches, eq(enrollments.batchId, batches.id))
    .where(
      and(
        eq(enrollments.studentId, student.id),
        eq(batches.courseId, course.id),
        isNull(enrollments.removedAt),
      ),
    )
    .limit(1);
  if (!enrollment) notFound();

  const publishedMissions = await db
    .select()
    .from(missions)
    .where(and(eq(missions.courseId, course.id), eq(missions.status, "published")))
    .orderBy(asc(missions.position));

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
              eq(studentMissionState.studentId, student.id),
              inArray(
                studentMissionState.missionId,
                publishedMissions.map((m) => m.id),
              ),
            ),
          )
      : [];

  const stateMap = new Map(states.map((s) => [s.missionId, s.status]));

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
      .where(eq(studentBadges.studentId, student.id))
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

  return (
    <StudentWorldClient
      studentAvatar={student.avatar}
      showBackToHome
      initialCourseId={course.id}
      regions={[
        {
          courseId: course.id,
          slug: course.slug,
          title: pick(locale, { en: course.titleEn, bn: course.titleBn }),
          regionName: pick(locale, { en: course.regionNameEn, bn: course.regionNameBn }),
          description: pick(locale, { en: course.descriptionEn, bn: course.descriptionBn }),
          themeKey: course.themeKey,
          stops: publishedMissions.map((m) => ({
            id: m.id,
            position: m.position,
            title: pick(locale, { en: m.titleEn, bn: m.titleBn }),
            subtitle: pick(locale, { en: m.physicalTaskEn, bn: m.physicalTaskBn }),
            xpReward: m.xpReward,
            status: stateMap.get(m.id) ?? "locked",
          })),
        },
      ]}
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

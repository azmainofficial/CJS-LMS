import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { ShieldAlert } from "lucide-react";
import { ParentReportView, type ParentReportData } from "@/components/parent/parent-report-view";
import { getDb } from "@/db";
import {
  attendance,
  badges,
  batches,
  certificates,
  courses,
  missions,
  parentReportLinks,
  quizAttempts,
  quizzes,
  studentBadges,
  studentMissionState,
  submissions,
  users,
} from "@/db/schema";
import {
  REPORT_TOKEN_PATTERN,
  clientIpFromHeaders,
  hashReportToken,
  isReportLinkActive,
} from "@/lib/parent-report";
import { RATE_LIMIT_RULES, buildRateLimitKey, consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ParentReport");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

async function RateLimitedReport() {
  const t = await getTranslations("ParentReport");
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-16">
      <div className="game-card-3d w-full rounded-3xl p-8 text-center">
        <ShieldAlert aria-hidden className="mx-auto size-12 text-[#F6921E]" />
        <h1 className="mt-4 text-xl font-black text-[#1B1F3B]">{t("rateLimitedTitle")}</h1>
        <p className="mt-2 text-sm font-medium text-[#525B7A]">{t("rateLimitedBody")}</p>
      </div>
    </div>
  );
}

export default async function ParentReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Rate limit anonymous lookups per client IP (hashed by buildRateLimitKey).
  const headerStore = await headers();
  const clientIp = clientIpFromHeaders((name) => headerStore.get(name));
  const db = getDb();
  const rate = await consumeRateLimit(
    db,
    buildRateLimitKey("report", clientIp),
    RATE_LIMIT_RULES.parentReportLookup,
  );
  if (!rate.allowed) return <RateLimitedReport />;

  if (!REPORT_TOKEN_PATTERN.test(token)) notFound();

  const now = new Date();
  const tokenHash = hashReportToken(token);
  const [link] = await db
    .select({
      id: parentReportLinks.id,
      studentId: parentReportLinks.studentId,
      batchId: parentReportLinks.batchId,
      expiresAt: parentReportLinks.expiresAt,
      revokedAt: parentReportLinks.revokedAt,
    })
    .from(parentReportLinks)
    .where(
      and(
        eq(parentReportLinks.tokenHash, tokenHash),
        isNull(parentReportLinks.revokedAt),
        gt(parentReportLinks.expiresAt, now),
      ),
    )
    .limit(1);

  if (!link || !isReportLinkActive(link, now)) notFound();

  const [studentRows, batchRows] = await Promise.all([
    db
      .select({
        displayName: users.displayName,
        name: users.name,
        xp: users.xp,
        avatar: users.avatar,
      })
      .from(users)
      .where(eq(users.id, link.studentId))
      .limit(1),
    db
      .select({
        batchName: batches.name,
        courseId: batches.courseId,
        titleEn: courses.titleEn,
        titleBn: courses.titleBn,
      })
      .from(batches)
      .innerJoin(courses, eq(batches.courseId, courses.id))
      .where(eq(batches.id, link.batchId))
      .limit(1),
  ]);

  const student = studentRows[0];
  const batchCourse = batchRows[0];
  if (!student || !batchCourse) notFound();

  const [publishedMissions, attendanceRows, badgeRows, certificateRows, feedbackRows] =
    await Promise.all([
      db
        .select({
          id: missions.id,
          titleEn: missions.titleEn,
          titleBn: missions.titleBn,
          position: missions.position,
        })
        .from(missions)
        .where(
          and(
            eq(missions.courseId, batchCourse.courseId),
            eq(missions.status, "published"),
          ),
        )
        .orderBy(asc(missions.position)),
      db
        .select({ status: attendance.status })
        .from(attendance)
        .where(
          and(
            eq(attendance.batchId, link.batchId),
            eq(attendance.studentId, link.studentId),
          ),
        ),
      db
        .select({
          id: badges.id,
          titleEn: badges.titleEn,
          titleBn: badges.titleBn,
          iconKey: badges.iconKey,
          awardedAt: studentBadges.awardedAt,
          sortOrder: badges.sortOrder,
        })
        .from(studentBadges)
        .innerJoin(badges, eq(studentBadges.badgeId, badges.id))
        .where(eq(studentBadges.studentId, link.studentId))
        .orderBy(asc(badges.sortOrder), asc(studentBadges.awardedAt)),
      db
        .select({
          id: certificates.id,
          serial: certificates.serial,
          issuedAt: certificates.issuedAt,
        })
        .from(certificates)
        .where(
          and(
            eq(certificates.studentId, link.studentId),
            eq(certificates.courseId, batchCourse.courseId),
          ),
        )
        .orderBy(desc(certificates.issuedAt)),
      db
        .select({
          id: submissions.id,
          missionTitleEn: missions.titleEn,
          missionTitleBn: missions.titleBn,
          marks: submissions.marks,
          feedback: submissions.feedback,
          reviewedAt: submissions.reviewedAt,
        })
        .from(submissions)
        .innerJoin(missions, eq(submissions.missionId, missions.id))
        .where(
          and(
            eq(submissions.studentId, link.studentId),
            eq(missions.courseId, batchCourse.courseId),
            eq(submissions.status, "approved"),
          ),
        )
        .orderBy(desc(submissions.reviewedAt)),
    ]);

  const missionIds = publishedMissions.map((mission) => mission.id);

  const [stateRows, quizRows] = await Promise.all([
    missionIds.length > 0
      ? db
          .select({
            missionId: studentMissionState.missionId,
            status: studentMissionState.status,
            completedAt: studentMissionState.completedAt,
          })
          .from(studentMissionState)
          .where(
            and(
              eq(studentMissionState.studentId, link.studentId),
              inArray(studentMissionState.missionId, missionIds),
            ),
          )
      : Promise.resolve([]),
    missionIds.length > 0
      ? db
          .select({
            id: quizzes.id,
            missionId: quizzes.missionId,
          })
          .from(quizzes)
          .where(inArray(quizzes.missionId, missionIds))
      : Promise.resolve([]),
  ]);

  const stateByMission = new Map(stateRows.map((row) => [row.missionId, row]));
  const chapters = publishedMissions.map((mission) => {
    const state = stateByMission.get(mission.id);
    return {
      missionId: mission.id,
      titleEn: mission.titleEn,
      titleBn: mission.titleBn,
      position: mission.position,
      completed: state?.status === "completed",
      completedAt: state?.completedAt ? state.completedAt.toISOString() : null,
    };
  });

  const quizIds = quizRows.map((quiz) => quiz.id);
  const attemptRows =
    quizIds.length > 0
      ? await db
          .select({
            quizId: quizAttempts.quizId,
            attemptNumber: quizAttempts.attemptNumber,
            scorePercent: quizAttempts.scorePercent,
            passed: quizAttempts.passed,
            submittedAt: quizAttempts.submittedAt,
          })
          .from(quizAttempts)
          .where(
            and(
              eq(quizAttempts.studentId, link.studentId),
              inArray(quizAttempts.quizId, quizIds),
            ),
          )
          .orderBy(asc(quizAttempts.attemptNumber))
      : [];

  const attemptsByQuiz = new Map<string, typeof attemptRows>();
  for (const attempt of attemptRows) {
    if (attempt.submittedAt === null || attempt.scorePercent === null) continue;
    const list = attemptsByQuiz.get(attempt.quizId);
    if (list) list.push(attempt);
    else attemptsByQuiz.set(attempt.quizId, [attempt]);
  }

  const missionById = new Map(publishedMissions.map((mission) => [mission.id, mission]));
  const quizzesReport = quizRows
    .map((quiz) => {
      const mission = missionById.get(quiz.missionId);
      const submitted = attemptsByQuiz.get(quiz.id) ?? [];
      const latest = submitted.length > 0 ? submitted[submitted.length - 1] : undefined;
      const best =
        submitted.length > 0
          ? Math.max(...submitted.map((attempt) => attempt.scorePercent ?? 0))
          : null;
      return {
        quizId: quiz.id,
        position: mission?.position ?? 0,
        titleEn: mission?.titleEn ?? "",
        titleBn: mission?.titleBn ?? "",
        bestScorePercent: best,
        latestScorePercent: latest?.scorePercent ?? null,
        passed: submitted.some((attempt) => attempt.passed),
        attemptsCount: submitted.length,
      };
    })
    .sort((a, b) => a.position - b.position);

  const presentCount = attendanceRows.filter((row) => row.status === "present").length;

  const report: ParentReportData = {
    student: {
      displayName: student.displayName,
      name: student.name,
      xp: student.xp,
      avatar: student.avatar,
    },
    batchName: batchCourse.batchName,
    course: {
      titleEn: batchCourse.titleEn,
      titleBn: batchCourse.titleBn,
    },
    chapters,
    quizzes: quizzesReport,
    feedback: feedbackRows.map((row) => ({
      submissionId: row.id,
      missionTitleEn: row.missionTitleEn,
      missionTitleBn: row.missionTitleBn,
      marks: row.marks,
      feedback: row.feedback,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    })),
    attendance: {
      present: presentCount,
      total: attendanceRows.length,
    },
    badges: badgeRows.map((row) => ({
      id: row.id,
      titleEn: row.titleEn,
      titleBn: row.titleBn,
      iconKey: row.iconKey,
      awardedAt: row.awardedAt.toISOString(),
    })),
    certificates: certificateRows.map((row) => ({
      id: row.id,
      serial: row.serial,
      issuedAt: row.issuedAt.toISOString(),
    })),
    generatedAt: now.toISOString(),
    expiresAt: link.expiresAt.toISOString(),
  };

  return <ParentReportView report={report} />;
}

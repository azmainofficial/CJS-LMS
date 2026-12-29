import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { MediaBackupCard } from "@/components/teacher/media-backup-card";
import { ReviewSubmissionForm } from "@/components/teacher/review-submission-form";
import { getDb } from "@/db";
import {
  batches,
  courses,
  enrollments,
  missions,
  submissionMedia,
  submissions,
  users,
} from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import { isUuid } from "@/lib/uuid";

type PageProps = {
  params: Promise<{ submissionId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TeacherReview");
  return { title: t("metaTitle") };
}

export default async function TeacherReviewSubmissionPage({ params }: PageProps) {
  const { submissionId } = await params;
  const actor = await requireRole("teacher", "admin");
  if (!isUuid(submissionId)) notFound();

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("TeacherReview");
  const db = getDb();

  const [sub] = await db
    .select()
    .from(submissions)
    .where(eq(submissions.id, submissionId))
    .limit(1);
  if (!sub) notFound();

  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.id, sub.missionId))
    .limit(1);
  if (!mission) notFound();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, mission.courseId))
    .limit(1);
  if (!course) notFound();

  if (actor.role === "teacher") {
    const [owned] = await db
      .select({ id: batches.id })
      .from(enrollments)
      .innerJoin(batches, eq(enrollments.batchId, batches.id))
      .where(
        and(
          eq(enrollments.studentId, sub.studentId),
          eq(batches.courseId, mission.courseId),
          eq(batches.teacherId, actor.id),
          isNull(enrollments.removedAt),
        ),
      )
      .limit(1);
    if (!owned) notFound();
  }

  const [student] = await db
    .select({ id: users.id, displayName: users.displayName, email: users.email })
    .from(users)
    .where(eq(users.id, sub.studentId))
    .limit(1);
  if (!student) notFound();

  const mediaRows = await db
    .select({
      id: submissionMedia.id,
      kind: submissionMedia.kind,
      sizeBytes: submissionMedia.sizeBytes,
      backedUpAt: submissionMedia.backedUpAt,
      storageDeletedAt: submissionMedia.storageDeletedAt,
    })
    .from(submissionMedia)
    .where(eq(submissionMedia.submissionId, sub.id));

  const hasActiveVideo = mediaRows.some(
    (m) => m.kind === "video" && !m.storageDeletedAt,
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/teacher"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {t("backToTeacher")}
        </Link>
        <p className="mt-2 text-xs font-bold text-[#007A68]">
          {pick(locale, { en: course.titleEn, bn: course.titleBn })} •{" "}
          {t("chapter", { number: formatNumber(mission.position, locale) })}
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {pick(locale, { en: mission.titleEn, bn: mission.titleBn })}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {t("studentMeta", {
            name: student.displayName || student.email,
            attempt: formatNumber(sub.attemptNumber, locale),
            date: formatDate(sub.createdAt, locale),
          })}
        </p>
      </div>

      {/* Student's answer, photos & demo video (with backup download & archive badges) */}
      <section className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-extrabold text-slate-900">{t("studentWorkHeading")}</h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {sub.textAnswer}
        </p>

        <MediaBackupCard
          items={mediaRows.map((m) => ({
            id: m.id,
            kind: m.kind,
            sizeBytes: m.sizeBytes,
            backedUp: Boolean(m.backedUpAt),
            archived: Boolean(m.storageDeletedAt),
          }))}
        />
      </section>

      <ReviewSubmissionForm
        submissionId={sub.id}
        initialStatus={sub.status}
        missionXp={mission.xpReward}
        hasActiveVideo={hasActiveVideo}
      />
    </div>
  );
}

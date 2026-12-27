import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ScheduleManager } from "@/components/teacher/schedule-manager";
import { getDb } from "@/db";
import { batches, courses, missions, missionSchedules } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherBatch } from "@/lib/dal";
import { pick } from "@/lib/i18n";

type PageProps = {
  params: Promise<{ batchId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TeacherSchedule");
  return { title: t("metaTitle") };
}

export default async function TeacherBatchSchedulePage({ params }: PageProps) {
  const { batchId } = await params;
  await requireTeacherBatch(batchId);

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("TeacherSchedule");
  const db = getDb();

  const [batch] = await db.select().from(batches).where(eq(batches.id, batchId)).limit(1);
  if (!batch) notFound();

  const [course] = await db.select().from(courses).where(eq(courses.id, batch.courseId)).limit(1);
  if (!course) notFound();

  const [publishedMissions, schedules] = await Promise.all([
    db
      .select({
        id: missions.id,
        position: missions.position,
        titleEn: missions.titleEn,
        titleBn: missions.titleBn,
      })
      .from(missions)
      .where(and(eq(missions.courseId, course.id), eq(missions.status, "published")))
      .orderBy(asc(missions.position)),
    db
      .select({
        missionId: missionSchedules.missionId,
        unlockAt: missionSchedules.unlockAt,
      })
      .from(missionSchedules)
      .where(eq(missionSchedules.batchId, batch.id)),
  ]);

  const scheduleByMission = new Map(
    schedules.map((s) => [s.missionId, s.unlockAt.toISOString()]),
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/teacher/batches/${batch.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {t("backToBatch")}
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-[#009B85]">
            <CalendarClock aria-hidden className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {t("heading", { batch: batch.name })}
            </h1>
            <p className="text-xs text-slate-500">{t("subtitle")}</p>
          </div>
        </div>
      </div>

      <ScheduleManager
        batchId={batch.id}
        rows={publishedMissions.map((m) => ({
          missionId: m.id,
          position: m.position,
          title: pick(locale, { en: m.titleEn, bn: m.titleBn }),
          unlockAtIso: scheduleByMission.get(m.id) ?? null,
        }))}
      />
    </div>
  );
}

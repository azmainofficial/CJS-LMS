import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, Target } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  BatchGoalsManager,
  type BatchGoalRow,
} from "@/components/teacher/batch-goals-manager";
import { getDb } from "@/db";
import { batches, courses } from "@/db/schema";
import { requireTeacherBatch } from "@/lib/dal";
import {
  getBatchSocialSettings,
  getBatchTeamGoalsWithProgress,
  syncTeamGoalsForBatch,
} from "@/lib/social-server";

type PageProps = {
  params: Promise<{ batchId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BatchGoals");
  return { title: t("metaTitle") };
}

export default async function TeacherBatchGoalsPage({ params }: PageProps) {
  const { batchId } = await params;
  await requireTeacherBatch(batchId);

  const t = await getTranslations("BatchGoals");
  const db = getDb();

  const [batch] = await db.select().from(batches).where(eq(batches.id, batchId)).limit(1);
  if (!batch) notFound();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, batch.courseId))
    .limit(1);
  if (!course) notFound();

  // Lazily mark any reached goals complete before reading them.
  await syncTeamGoalsForBatch(db, batch.id);

  const [settings, goals] = await Promise.all([
    getBatchSocialSettings(batch.id, db),
    getBatchTeamGoalsWithProgress(batch.id, db),
  ]);

  const rows: BatchGoalRow[] = goals.map((goal) => ({
    id: goal.id,
    titleEn: goal.titleEn,
    titleBn: goal.titleBn,
    targetChapters: goal.targetChapters,
    progress: goal.progress,
    completedAtIso: goal.completedAt ? goal.completedAt.toISOString() : null,
    createdAtIso: goal.createdAt.toISOString(),
  }));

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
            <Target aria-hidden className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {t("heading", { batch: batch.name })}
            </h1>
            <p className="text-xs text-slate-500">{t("subtitle")}</p>
          </div>
        </div>
      </div>

      <BatchGoalsManager batchId={batch.id} initialSettings={settings} goals={rows} />
    </div>
  );
}

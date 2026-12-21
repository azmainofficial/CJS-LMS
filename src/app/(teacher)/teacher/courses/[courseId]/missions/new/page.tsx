import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { NewMissionForm } from "@/components/teacher/new-mission-form";
import { getDb } from "@/db";
import { courses } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireTeacherCourse } from "@/lib/dal";
import { pick } from "@/lib/i18n";

type PageProps = {
  params: Promise<{ courseId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MissionNew");
  return { title: t("metaTitle") };
}

export default async function NewMissionPage({ params }: PageProps) {
  const { courseId } = await params;
  await requireTeacherCourse(courseId);

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("MissionNew");
  const [course] = await getDb()
    .select()
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) notFound();

  const courseTitle = pick(locale, { en: course.titleEn, bn: course.titleBn });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/teacher/courses/${course.id}/missions`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {t("backToMissions")}
        </Link>
        <p className="mt-2 text-xs font-semibold text-primary">{courseTitle}</p>
        <h1 className="text-2xl font-extrabold tracking-tight">{t("heading")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <NewMissionForm courseId={course.id} />
    </div>
  );
}

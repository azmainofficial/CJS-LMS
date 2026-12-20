import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/action-form";
import { CourseFields } from "@/components/admin/course-fields";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { batches, courses, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { isUuid } from "@/lib/uuid";
import { COURSE_THEMES } from "@/lib/validation/admin";
import { updateCourse } from "@/server/actions/courses";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminCourses");
  return { title: t("editHeading") };
}

/** `/admin/courses/[courseId]` — edit one course and see its batches. */
export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  await requireRole("admin");
  const { courseId } = await params;

  // Reject malformed ids before they reach a UUID column (would throw).
  if (!isUuid(courseId)) notFound();

  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("AdminCourses");
  const db = getDb();

  const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!course) notFound();

  const courseBatches = await db
    .select({
      id: batches.id,
      name: batches.name,
      teacherId: batches.teacherId,
      teacherName: users.displayName,
      teacherEmail: users.email,
    })
    .from(batches)
    .leftJoin(users, eq(batches.teacherId, users.id))
    .where(eq(batches.courseId, course.id))
    .orderBy(asc(batches.name));

  const themeKey = (COURSE_THEMES as readonly string[]).includes(course.themeKey)
    ? (course.themeKey as (typeof COURSE_THEMES)[number])
    : "meadow";
  const title = pick(locale, { en: course.titleEn, bn: course.titleBn });
  const region = pick(locale, { en: course.regionNameEn, bn: course.regionNameBn });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/courses"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 rounded-full")}
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("backToCourses")}
        </Link>
        <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {t("slugValue", { slug: course.slug })}
        </span>
      </div>

      <div className="mt-4">
        <AdminPageHeader
          icon={<BookOpen className="size-5" />}
          title={t("editHeading")}
          subtitle={`${title} · ${region}`}
        />
      </div>

      <section className="mt-6 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
        <ActionForm action={updateCourse}>
          <input type="hidden" name="courseId" value={course.id} />
          <CourseFields
            idPrefix="edit-course"
            defaults={{
              titleEn: course.titleEn,
              titleBn: course.titleBn,
              regionNameEn: course.regionNameEn,
              regionNameBn: course.regionNameBn,
              descriptionEn: course.descriptionEn,
              descriptionBn: course.descriptionBn,
              slug: course.slug,
              themeKey,
              sortOrder: course.sortOrder,
            }}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <SubmitButton
              label={t("editSubmit")}
              pendingLabel={t("saving")}
              size="lg"
              className="h-10 w-full px-5 sm:w-auto"
            />
            <p className="text-xs text-muted-foreground">
              {t("themeValue", { theme: t(`themes.${themeKey}`) })} ·{" "}
              {t("orderValue", { order: formatNumber(course.sortOrder, locale) })} ·{" "}
              {t("batchCount", { count: formatNumber(courseBatches.length, locale) })}
            </p>
          </div>
        </ActionForm>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">
            {t("batchHeading", { count: formatNumber(courseBatches.length, locale) })}
          </h2>
          <Link
            href={`/admin/batches?courseId=${course.id}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full")}
          >
            {t("manageBatches")}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>

        {courseBatches.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
            {t("batchEmpty")}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {courseBatches.map((batch) => (
              <li
                key={batch.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-4 shadow-xs"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold break-words">{batch.name}</p>
                  <p className="mt-0.5 text-xs break-all text-muted-foreground">
                    {batch.teacherId
                      ? batch.teacherName || batch.teacherEmail || "—"
                      : t("batchNoTeacher")}
                  </p>
                </div>
                <Link
                  href={`/admin/batches?courseId=${course.id}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {t("manageBatches")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

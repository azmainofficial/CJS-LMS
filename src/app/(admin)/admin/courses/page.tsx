import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { ArrowRight, BookOpen } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/action-form";
import { CourseFields } from "@/components/admin/course-fields";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { batches, courses } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatNumber, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { COURSE_THEMES } from "@/lib/validation/admin";
import { createCourse } from "@/server/actions/courses";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminCourses");
  return { title: t("metaTitle") };
}

/**
 * `/admin/courses` — create a bilingual course (story region) and jump into
 * existing ones (docs/08 §5.5, §6.9). Courses are created with a URL slug;
 * blank slugs are derived from the English title server-side.
 */
export default async function AdminCoursesPage() {
  await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("AdminCourses");
  const db = getDb();

  const [courseRows, batchRefs] = await Promise.all([
    db.select().from(courses).orderBy(asc(courses.sortOrder), asc(courses.titleEn)),
    db.select({ courseId: batches.courseId }).from(batches),
  ]);

  const batchCounts = new Map<string, number>();
  for (const ref of batchRefs) {
    batchCounts.set(ref.courseId, (batchCounts.get(ref.courseId) ?? 0) + 1);
  }

  return (
    <div>
      <AdminPageHeader
        icon={<BookOpen className="size-5" />}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <section className="mt-6 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
        <h2 className="text-sm font-bold">{t("createHeading")}</h2>
        <ActionForm action={createCourse} resetOnSuccess className="mt-4">
          <CourseFields idPrefix="create-course" />
          <SubmitButton
            label={t("createSubmit")}
            pendingLabel={t("creating")}
            size="lg"
            className="h-10 w-full px-5 sm:w-auto"
          />
        </ActionForm>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">
          {t("listHeading", { count: formatNumber(courseRows.length, locale) })}
        </h2>

        {courseRows.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {courseRows.map((course) => {
              const themeKey = (COURSE_THEMES as readonly string[]).includes(course.themeKey)
                ? (course.themeKey as (typeof COURSE_THEMES)[number])
                : "meadow";
              const description = pick(locale, {
                en: course.descriptionEn,
                bn: course.descriptionBn,
              }).trim();

              return (
                <li key={course.id}>
                  <article className="flex h-full flex-col rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
                    <h3 className="text-base font-bold break-words">
                      {pick(locale, { en: course.titleEn, bn: course.titleBn })}
                    </h3>
                    <p className="mt-0.5 text-xs break-words text-muted-foreground">
                      {pick(locale, {
                        en: course.regionNameEn,
                        bn: course.regionNameBn,
                      })}
                    </p>
                    <p className="mt-2 flex-1 text-sm leading-relaxed break-words text-muted-foreground">
                      {description || t("noDescription")}
                    </p>

                    <ul className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      <li className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                        {t("themeValue", { theme: t(`themes.${themeKey}`) })}
                      </li>
                      <li className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                        {t("orderValue", { order: formatNumber(course.sortOrder, locale) })}
                      </li>
                      <li className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                        {t("batchCount", {
                          count: formatNumber(batchCounts.get(course.id) ?? 0, locale),
                        })}
                      </li>
                      <li className="max-w-full truncate rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
                        {t("slugValue", { slug: course.slug })}
                      </li>
                    </ul>

                    <div className="mt-4">
                      <Link
                        href={`/admin/courses/${course.id}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "lg" }),
                          "h-10 rounded-full px-4",
                        )}
                      >
                        {t("openCourse")}
                        <ArrowRight aria-hidden className="size-4" />
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

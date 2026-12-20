"use server";

import { revalidatePath } from "next/cache";
import { eq, ne, and } from "drizzle-orm";
import { getDb } from "@/db";
import { courses } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/admin/action-state";
import { formString } from "@/lib/admin/form";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { slugify } from "@/lib/slug";
import { courseSchema, updateCourseSchema } from "@/lib/validation/admin";

/**
 * Admin course actions (docs/08 §5.5, §6.9). Courses are bilingual and map to
 * regions on the story map (docs/02); audience is students via batches.
 */

function revalidateCourses(courseId?: string) {
  revalidatePath("/admin/courses");
  if (courseId) revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/admin/batches");
  revalidatePath("/admin");
}

export async function createCourse(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");

  const titleEn = formString(formData, "titleEn");
  const rawSlug = formString(formData, "slug").trim().toLowerCase();
  const parsed = courseSchema.safeParse({
    titleEn,
    titleBn: formString(formData, "titleBn"),
    regionNameEn: formString(formData, "regionNameEn"),
    regionNameBn: formString(formData, "regionNameBn"),
    descriptionEn: formString(formData, "descriptionEn"),
    descriptionBn: formString(formData, "descriptionBn"),
    slug: rawSlug || slugify(titleEn),
    themeKey: formString(formData, "themeKey"),
    sortOrder: formString(formData, "sortOrder") || "0",
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [taken] = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.slug, input.slug))
        .limit(1);
      if (taken) return actionError("slugTaken");

      const [created] = await tx
        .insert(courses)
        .values({
          slug: input.slug,
          titleEn: input.titleEn,
          titleBn: input.titleBn,
          regionNameEn: input.regionNameEn,
          regionNameBn: input.regionNameBn,
          descriptionEn: input.descriptionEn,
          descriptionBn: input.descriptionBn,
          themeKey: input.themeKey,
          sortOrder: input.sortOrder,
          createdBy: actor.id,
        })
        .returning({ id: courses.id });
      if (!created) return actionError("unknown");

      await writeAudit(tx, {
        actorId: actor.id,
        action: "course.create",
        entityType: "course",
        entityId: created.id,
        metadata: { slug: input.slug, titleEn: input.titleEn, themeKey: input.themeKey },
      });

      return actionSuccess("courseCreated");
    });

    if (result.status === "success") revalidateCourses();
    return result;
  } catch (error) {
    if (isUniqueViolation(error)) return actionError("slugTaken");
    console.error("createCourse failed:", error);
    return actionError("unknown");
  }
}

export async function updateCourse(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");

  const courseId = formString(formData, "courseId");
  const titleEn = formString(formData, "titleEn");
  const rawSlug = formString(formData, "slug").trim().toLowerCase();
  const parsed = updateCourseSchema.safeParse({
    courseId,
    titleEn,
    titleBn: formString(formData, "titleBn"),
    regionNameEn: formString(formData, "regionNameEn"),
    regionNameBn: formString(formData, "regionNameBn"),
    descriptionEn: formString(formData, "descriptionEn"),
    descriptionBn: formString(formData, "descriptionBn"),
    slug: rawSlug || slugify(titleEn),
    themeKey: formString(formData, "themeKey"),
    sortOrder: formString(formData, "sortOrder") || "0",
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [existing] = await tx
        .select({ id: courses.id, slug: courses.slug, titleEn: courses.titleEn })
        .from(courses)
        .where(eq(courses.id, input.courseId))
        .limit(1);
      if (!existing) return actionError("courseNotFound");

      const [taken] = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(and(eq(courses.slug, input.slug), ne(courses.id, existing.id)))
        .limit(1);
      if (taken) return actionError("slugTaken");

      await tx
        .update(courses)
        .set({
          slug: input.slug,
          titleEn: input.titleEn,
          titleBn: input.titleBn,
          regionNameEn: input.regionNameEn,
          regionNameBn: input.regionNameBn,
          descriptionEn: input.descriptionEn,
          descriptionBn: input.descriptionBn,
          themeKey: input.themeKey,
          sortOrder: input.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(courses.id, existing.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "course.update",
        entityType: "course",
        entityId: existing.id,
        metadata: {
          previousSlug: existing.slug,
          slug: input.slug,
          previousTitleEn: existing.titleEn,
          titleEn: input.titleEn,
        },
      });

      return actionSuccess("courseUpdated");
    });

    if (result.status === "success") revalidateCourses(input.courseId);
    return result;
  } catch (error) {
    if (isUniqueViolation(error)) return actionError("slugTaken");
    console.error("updateCourse failed:", error);
    return actionError("unknown");
  }
}

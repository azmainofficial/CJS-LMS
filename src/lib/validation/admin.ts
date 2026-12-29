import { z } from "zod";
import { normalizeEmail } from "@/lib/email";

/**
 * Shared admin Zod schemas (client + server). Server actions always re-parse
 * the FormData with these — client validation is only a convenience.
 * See docs/08-v1-architecture-blueprint.md §6.9 & §7.
 */

export const USER_ROLES = ["admin", "teacher", "student"] as const;
export const COURSE_THEMES = ["meadow", "forest", "ocean", "space", "lab"] as const;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const userRoleSchema = z.enum(USER_ROLES);
export const courseThemeSchema = z.enum(COURSE_THEMES);

const requiredText = (max: number) => z.string().trim().min(1).max(max);

/** Optional text field: blank → null, otherwise trimmed and length-capped. */
const optionalDisplayName = z
  .string()
  .trim()
  .max(80)
  .transform((value) => (value === "" ? null : value));

/** Optional UUID select: blank → null, otherwise must be a valid UUID. */
const optionalUuid = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .pipe(z.uuid().nullable());

export const inviteSchema = z.object({
  email: z.string().trim().max(254).transform(normalizeEmail).pipe(z.email()),
  role: userRoleSchema,
  displayName: optionalDisplayName,
  defaultBatchId: optionalUuid,
});
export type InviteInput = z.infer<typeof inviteSchema>;

export const updateAllowlistSchema = z.object({
  entryId: z.uuid(),
  role: userRoleSchema,
  displayName: optionalDisplayName,
  defaultBatchId: optionalUuid,
});

export const entryIdSchema = z.object({ entryId: z.uuid() });
export const userIdSchema = z.object({ userId: z.uuid() });

export const displayNameSchema = z.object({
  userId: z.uuid(),
  displayName: requiredText(80),
});

export const roleUpdateSchema = z.object({
  userId: z.uuid(),
  role: userRoleSchema,
});

export const ADMIN_MIN_PASSWORD_LENGTH = 6;
export const ADMIN_MAX_PASSWORD_LENGTH = 128;

export const resetPasswordSchema = z.object({
  userId: z.uuid(),
  password: z
    .string()
    .trim()
    .min(ADMIN_MIN_PASSWORD_LENGTH)
    .max(ADMIN_MAX_PASSWORD_LENGTH),
});

export const courseSchema = z.object({
  titleEn: requiredText(120),
  titleBn: requiredText(120),
  regionNameEn: requiredText(80),
  regionNameBn: requiredText(80),
  descriptionEn: z.string().trim().max(1000),
  descriptionBn: z.string().trim().max(1000),
  slug: z.string().trim().min(1).max(80).regex(SLUG_PATTERN),
  themeKey: courseThemeSchema,
  sortOrder: z.coerce.number().int().min(0).max(999),
});
export type CourseInput = z.infer<typeof courseSchema>;

export const updateCourseSchema = courseSchema.extend({ courseId: z.uuid() });

export const batchCreateSchema = z.object({
  courseId: z.uuid(),
  name: requiredText(80),
  teacherId: optionalUuid,
});

export const batchRenameSchema = z.object({
  batchId: z.uuid(),
  name: requiredText(80),
});

export const batchAssignTeacherSchema = z.object({
  batchId: z.uuid(),
  teacherId: optionalUuid,
});

export const enrollStudentSchema = z.object({
  batchId: z.uuid(),
  studentId: z.uuid(),
});

export const removeStudentSchema = z.object({
  enrollmentId: z.uuid(),
});

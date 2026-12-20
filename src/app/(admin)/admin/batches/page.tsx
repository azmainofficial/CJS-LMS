import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq, isNull } from "drizzle-orm";
import { ArrowRight, Layers } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/action-form";
import { Field, inputClass, selectClass } from "@/components/admin/field";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { batches, courses, enrollments, users } from "@/db/schema";
import type { AppLocale } from "@/i18n/config";
import { requireRole } from "@/lib/dal";
import { formatDate, formatNumber, pick } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { isUuid } from "@/lib/uuid";
import {
  assignTeacher,
  createBatch,
  renameBatch,
} from "@/server/actions/batches";
import { enrollStudent, removeStudent } from "@/server/actions/enrollments";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminBatches");
  return { title: t("metaTitle") };
}

type AdminBatchesPageProps = {
  searchParams: Promise<{ courseId?: string | string[] }>;
};

/**
 * `/admin/batches` — create batches inside a course, assign one teacher, and
 * enroll/remove students (docs/08 §2.3, §5.5, §6.9). Enrolling seeds mission
 * states server-side; removing is a soft delete that keeps progress.
 */
export default async function AdminBatchesPage({ searchParams }: AdminBatchesPageProps) {
  await requireRole("admin");
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("AdminBatches");
  const db = getDb();
  const { courseId: courseParam } = await searchParams;

  const [courseRows, batchRows, allUsers, activeEnrollmentRows] = await Promise.all([
    db
      .select({ id: courses.id, titleEn: courses.titleEn, titleBn: courses.titleBn })
      .from(courses)
      .orderBy(asc(courses.sortOrder), asc(courses.titleEn)),
    db
      .select({
        id: batches.id,
        name: batches.name,
        courseId: batches.courseId,
        teacherId: batches.teacherId,
        courseTitleEn: courses.titleEn,
        courseTitleBn: courses.titleBn,
      })
      .from(batches)
      .innerJoin(courses, eq(batches.courseId, courses.id))
      .orderBy(asc(courses.sortOrder), asc(courses.titleEn), asc(batches.name)),
    db
      .select({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .orderBy(asc(users.displayName), asc(users.email)),
    db
      .select({
        id: enrollments.id,
        batchId: enrollments.batchId,
        studentId: enrollments.studentId,
        createdAt: enrollments.createdAt,
      })
      .from(enrollments)
      .where(isNull(enrollments.removedAt))
      .orderBy(asc(enrollments.createdAt)),
  ]);

  const usersById = new Map(allUsers.map((user) => [user.id, user]));
  const activeStudents = allUsers.filter((user) => user.role === "student" && user.isActive);
  const hasInactiveStudents = allUsers.some((user) => user.role === "student" && !user.isActive);
  const activeTeachers = allUsers.filter((user) => user.role === "teacher" && user.isActive);

  const assignedTeacherIds = new Set(
    batchRows
      .map((batch) => batch.teacherId)
      .filter((id): id is string => id !== null),
  );
  // Keep an already-assigned (now inactive / role-changed) user selectable so
  // opening a batch never silently swaps them for "Unassigned".
  const teacherOptions = allUsers.filter(
    (user) => (user.role === "teacher" && user.isActive) || assignedTeacherIds.has(user.id),
  );

  const enrollmentsByBatch = new Map<string, typeof activeEnrollmentRows>();
  for (const row of activeEnrollmentRows) {
    const list = enrollmentsByBatch.get(row.batchId);
    if (list) list.push(row);
    else enrollmentsByBatch.set(row.batchId, [row]);
  }

  const requestedCourseId =
    typeof courseParam === "string" && isUuid(courseParam) ? courseParam : null;
  const initialCourseId =
    requestedCourseId && courseRows.some((course) => course.id === requestedCourseId)
      ? requestedCourseId
      : "";

  function userLabel(user: (typeof allUsers)[number]): string {
    return user.displayName ? `${user.displayName} · ${user.email}` : user.email;
  }

  function teacherOptionLabel(user: (typeof allUsers)[number]): string {
    const suffix =
      user.role !== "teacher"
        ? ` ${t("teacherNotRoleSuffix")}`
        : !user.isActive
          ? ` ${t("teacherInactiveSuffix")}`
          : "";
    return `${userLabel(user)}${suffix}`;
  }

  return (
    <div>
      <AdminPageHeader
        icon={<Layers className="size-5" />}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <section className="mt-6 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
        <h2 className="text-sm font-bold">{t("createHeading")}</h2>

        {courseRows.length === 0 ? (
          <div className="mt-3">
            <p className="text-sm leading-relaxed text-muted-foreground">{t("needCourse")}</p>
            <Link
              href="/admin/courses"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "mt-3 h-10 rounded-full px-5",
              )}
            >
              {t("goToCourses")}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        ) : (
          <ActionForm action={createBatch} resetOnSuccess className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("courseLabel")} htmlFor="batch-course">
                <select
                  id="batch-course"
                  name="courseId"
                  required
                  defaultValue={initialCourseId}
                  className={selectClass}
                >
                  <option value="" disabled>
                    {t("coursePlaceholder")}
                  </option>
                  {courseRows.map((course) => (
                    <option key={course.id} value={course.id}>
                      {pick(locale, { en: course.titleEn, bn: course.titleBn })}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("nameLabel")} htmlFor="batch-name">
                <input
                  id="batch-name"
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="off"
                  placeholder={t("namePlaceholder")}
                  className={inputClass}
                />
              </Field>
              <Field
                label={t("teacherLabel")}
                htmlFor="batch-teacher"
                hint={activeTeachers.length === 0 ? t("noTeachersHint") : undefined}
                className="sm:col-span-2"
              >
                <select
                  id="batch-teacher"
                  name="teacherId"
                  defaultValue=""
                  className={selectClass}
                >
                  <option value="">{t("unassigned")}</option>
                  {activeTeachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {userLabel(teacher)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <SubmitButton
              label={t("createSubmit")}
              pendingLabel={t("creating")}
              size="lg"
              className="h-10 w-full px-5 sm:w-auto"
            />
          </ActionForm>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">
          {t("listHeading", { count: formatNumber(batchRows.length, locale) })}
        </h2>

        {batchRows.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="mt-3 space-y-5">
            {batchRows.map((batch) => {
              const teacher = batch.teacherId ? usersById.get(batch.teacherId) : undefined;
              const batchEnrollments = enrollmentsByBatch.get(batch.id) ?? [];
              const enrolledIds = new Set(batchEnrollments.map((row) => row.studentId));
              const availableStudents = activeStudents.filter(
                (student) => !enrolledIds.has(student.id),
              );

              return (
                <li key={batch.id} className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold break-words">{batch.name}</h3>
                      <p className="mt-0.5 text-xs break-words text-muted-foreground">
                        {pick(locale, { en: batch.courseTitleEn, bn: batch.courseTitleBn })}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        teacher
                          ? "bg-primary/10 text-primary"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {teacher
                        ? t("teacherChip", { name: teacher.displayName || teacher.email })
                        : t("unassignedBadge")}
                    </span>
                  </div>

                  <details className="mt-3 rounded-xl border bg-background/60 px-3 py-2">
                    <summary className="cursor-pointer text-xs font-semibold text-primary select-none">
                      {t("renameSummary")}
                    </summary>
                    <ActionForm
                      action={renameBatch}
                      className="flex flex-wrap items-end gap-2 space-y-0 pt-3"
                    >
                      <input type="hidden" name="batchId" value={batch.id} />
                      <Field
                        label={t("renameLabel")}
                        htmlFor={`rename-${batch.id}`}
                        className="min-w-[12rem] flex-1"
                      >
                        <input
                          id={`rename-${batch.id}`}
                          name="name"
                          required
                          maxLength={80}
                          autoComplete="off"
                          defaultValue={batch.name}
                          className={inputClass}
                        />
                      </Field>
                      <SubmitButton
                        label={t("renameSubmit")}
                        pendingLabel={t("renaming")}
                        variant="outline"
                        size="lg"
                        className="h-10 px-4"
                      />
                    </ActionForm>
                  </details>

                  <div className="mt-4 border-t pt-4">
                    <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("teacherHeading")}
                    </h4>
                    {teacherOptions.length === 0 ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {t("noTeachers")}
                      </p>
                    ) : null}
                    <ActionForm
                      action={assignTeacher}
                      className="mt-2 flex flex-wrap items-end gap-2 space-y-0"
                    >
                      <input type="hidden" name="batchId" value={batch.id} />
                      <Field
                        label={t("teacherSelectLabel")}
                        htmlFor={`teacher-${batch.id}`}
                        className="min-w-[12rem] flex-1"
                      >
                        <select
                          id={`teacher-${batch.id}`}
                          name="teacherId"
                          defaultValue={batch.teacherId ?? ""}
                          className={selectClass}
                        >
                          <option value="">{t("unassigned")}</option>
                          {teacherOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {teacherOptionLabel(option)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <SubmitButton
                        label={t("assignSubmit")}
                        pendingLabel={t("assigning")}
                        variant="outline"
                        size="lg"
                        className="h-10 px-4"
                      />
                    </ActionForm>
                  </div>

                  <div className="mt-4 border-t pt-4">
                    <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("studentsHeading", {
                        count: formatNumber(batchEnrollments.length, locale),
                      })}
                    </h4>

                    {batchEnrollments.length === 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">{t("studentsEmpty")}</p>
                    ) : (
                      <ul className="mt-2 divide-y rounded-xl border bg-background/60">
                        {batchEnrollments.map((enrollment) => {
                          const student = usersById.get(enrollment.studentId);
                          if (!student) return null;
                          return (
                            <li
                              key={enrollment.id}
                              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 p-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold break-words">
                                  {student.displayName || student.email}
                                </p>
                                <p className="mt-0.5 text-xs break-all text-muted-foreground">
                                  {student.email} ·{" "}
                                  {t("joinedOn", {
                                    date: formatDate(enrollment.createdAt, locale),
                                  })}
                                </p>
                              </div>
                              <ActionForm
                                action={removeStudent}
                                className="flex flex-wrap items-center gap-x-2 gap-y-1 space-y-0"
                              >
                                <input
                                  type="hidden"
                                  name="enrollmentId"
                                  value={enrollment.id}
                                />
                                <SubmitButton
                                  label={t("remove")}
                                  pendingLabel={t("removing")}
                                  variant="destructive"
                                  size="sm"
                                  className="rounded-full"
                                />
                              </ActionForm>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="mt-4 rounded-xl border border-dashed bg-background/60 p-3">
                    <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("enrollHeading")}
                    </h4>

                    {activeStudents.length === 0 ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {t("noStudents")}
                      </p>
                    ) : availableStudents.length === 0 ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {t("allEnrolled")}
                      </p>
                    ) : (
                      <>
                        <ActionForm
                          action={enrollStudent}
                          resetOnSuccess
                          className="mt-2 flex flex-wrap items-end gap-2 space-y-0"
                        >
                          <input type="hidden" name="batchId" value={batch.id} />
                          <Field
                            label={t("enrollLabel")}
                            htmlFor={`enroll-${batch.id}`}
                            className="min-w-[13rem] flex-1"
                          >
                            <select
                              id={`enroll-${batch.id}`}
                              name="studentId"
                              required
                              defaultValue=""
                              className={selectClass}
                            >
                              <option value="" disabled>
                                {t("enrollPlaceholder")}
                              </option>
                              {availableStudents.map((student) => (
                                <option key={student.id} value={student.id}>
                                  {userLabel(student)}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <SubmitButton
                            label={t("enrollSubmit")}
                            pendingLabel={t("enrolling")}
                            variant="secondary"
                            size="lg"
                            className="h-10 px-4"
                          />
                        </ActionForm>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          {t("enrollHint")}
                        </p>
                      </>
                    )}

                    {hasInactiveStudents ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {t("inactiveStudentNote")}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

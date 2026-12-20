"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { batches, enrollments, users } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/admin/action-state";
import { formString } from "@/lib/admin/form";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/dal";
import { seedMissionStatesForCourse } from "@/lib/missions";
import {
  enrollStudentSchema,
  removeStudentSchema,
} from "@/lib/validation/admin";

/**
 * Admin enrollment actions (docs/08 §2.2, §5.5, §6.9).
 * - Enrolling seeds `student_mission_state` for every published mission in the
 *   course (first published mission available, rest locked) — idempotently.
 * - Removing is a soft delete (`removed_at`); all progress rows are retained.
 */

function revalidateEnrollments() {
  revalidatePath("/admin/batches");
  revalidatePath("/admin/users");
  revalidatePath("/admin");
}

export async function enrollStudent(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = enrollStudentSchema.safeParse({
    batchId: formString(formData, "batchId"),
    studentId: formString(formData, "studentId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [batch] = await tx
        .select({ id: batches.id, courseId: batches.courseId, name: batches.name })
        .from(batches)
        .where(eq(batches.id, input.batchId))
        .limit(1);
      if (!batch) return actionError("batchNotFound");

      const [student] = await tx
        .select({ id: users.id, role: users.role, isActive: users.isActive, email: users.email })
        .from(users)
        .where(eq(users.id, input.studentId))
        .limit(1);
      if (!student || student.role !== "student") return actionError("studentNotFound");
      if (!student.isActive) return actionError("studentInactive");

      const [existing] = await tx
        .select({ id: enrollments.id, removedAt: enrollments.removedAt })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, student.id),
            eq(enrollments.batchId, batch.id),
          ),
        )
        .limit(1);

      if (existing && existing.removedAt === null) return actionError("alreadyEnrolled");

      let reinstated = false;
      let enrollmentId: string;
      if (existing) {
        await tx
          .update(enrollments)
          .set({ removedAt: null })
          .where(eq(enrollments.id, existing.id));
        reinstated = true;
        enrollmentId = existing.id;
      } else {
        const [created] = await tx
          .insert(enrollments)
          .values({
            studentId: student.id,
            batchId: batch.id,
          })
          .returning({ id: enrollments.id });
        if (!created) return actionError("unknown");
        enrollmentId = created.id;
      }

      await seedMissionStatesForCourse(tx, {
        studentId: student.id,
        courseId: batch.courseId,
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "enrollment.enroll",
        entityType: "enrollment",
        entityId: enrollmentId,
        metadata: {
          batchId: batch.id,
          courseId: batch.courseId,
          studentId: student.id,
          studentEmail: student.email,
          reinstated,
        },
      });

      return actionSuccess("studentEnrolled");
    });

    if (result.status === "success") revalidateEnrollments();
    return result;
  } catch (error) {
    console.error("enrollStudent failed:", error);
    return actionError("unknown");
  }
}

export async function removeStudent(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = removeStudentSchema.safeParse({
    enrollmentId: formString(formData, "enrollmentId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [enrollment] = await tx
        .select({
          id: enrollments.id,
          batchId: enrollments.batchId,
          studentId: enrollments.studentId,
          removedAt: enrollments.removedAt,
        })
        .from(enrollments)
        .where(and(eq(enrollments.id, input.enrollmentId), isNull(enrollments.removedAt)))
        .limit(1);
      if (!enrollment) return actionError("enrollmentNotFound");

      await tx
        .update(enrollments)
        .set({ removedAt: new Date() })
        .where(eq(enrollments.id, enrollment.id));

      const [student] = await tx
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, enrollment.studentId))
        .limit(1);

      await writeAudit(tx, {
        actorId: actor.id,
        action: "enrollment.remove",
        entityType: "enrollment",
        entityId: enrollment.id,
        metadata: {
          batchId: enrollment.batchId,
          studentId: enrollment.studentId,
          studentEmail: student?.email ?? null,
        },
      });

      return actionSuccess("studentRemoved");
    });

    if (result.status === "success") revalidateEnrollments();
    return result;
  } catch (error) {
    console.error("removeStudent failed:", error);
    return actionError("unknown");
  }
}

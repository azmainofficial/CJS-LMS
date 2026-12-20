"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import { batches, courses, users } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/admin/action-state";
import { formString } from "@/lib/admin/form";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/dal";
import {
  batchAssignTeacherSchema,
  batchCreateSchema,
  batchRenameSchema,
} from "@/lib/validation/admin";

/**
 * Admin batch actions (docs/08 §5.5, §6.9). One teacher per batch in v1 (D6);
 * assigning `null` leaves the batch unassigned until an admin or teacher picks it up.
 */

function revalidateBatches(courseId?: string) {
  revalidatePath("/admin/batches");
  revalidatePath("/admin/courses");
  if (courseId) revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/admin");
}

/** Teachers must exist, be active, and have the teacher role to be assigned. */
async function assertAssignableTeacher(
  tx: DbTransaction,
  teacherId: string,
): Promise<boolean> {
  const [teacher] = await tx
    .select({ id: users.id, role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, teacherId))
    .limit(1);
  return Boolean(teacher && teacher.role === "teacher" && teacher.isActive);
}

export async function createBatch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = batchCreateSchema.safeParse({
    courseId: formString(formData, "courseId"),
    name: formString(formData, "name"),
    teacherId: formString(formData, "teacherId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [course] = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.id, input.courseId))
        .limit(1);
      if (!course) return actionError("courseNotFound");

      if (input.teacherId && !(await assertAssignableTeacher(tx, input.teacherId))) {
        return actionError("teacherNotFound");
      }

      const [created] = await tx
        .insert(batches)
        .values({
          courseId: course.id,
          name: input.name,
          teacherId: input.teacherId,
        })
        .returning({ id: batches.id });
      if (!created) return actionError("unknown");

      await writeAudit(tx, {
        actorId: actor.id,
        action: "batch.create",
        entityType: "batch",
        entityId: created.id,
        metadata: { courseId: course.id, name: input.name, teacherId: input.teacherId },
      });

      return actionSuccess("batchCreated");
    });

    if (result.status === "success") revalidateBatches(input.courseId);
    return result;
  } catch (error) {
    console.error("createBatch failed:", error);
    return actionError("unknown");
  }
}

export async function renameBatch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = batchRenameSchema.safeParse({
    batchId: formString(formData, "batchId"),
    name: formString(formData, "name"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [batch] = await tx
        .select({ id: batches.id, name: batches.name, courseId: batches.courseId })
        .from(batches)
        .where(eq(batches.id, input.batchId))
        .limit(1);
      if (!batch) return actionError("batchNotFound");

      await tx
        .update(batches)
        .set({ name: input.name, updatedAt: new Date() })
        .where(eq(batches.id, batch.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "batch.rename",
        entityType: "batch",
        entityId: batch.id,
        metadata: { previousName: batch.name, name: input.name, courseId: batch.courseId },
      });

      return actionSuccess("batchRenamed");
    });

    if (result.status === "success") {
      // Course id is only needed for the course page revalidation; fetch-free
      // revalidation of the list + generic course paths is enough here, and
      // the detail page is dynamic anyway.
      revalidateBatches();
    }
    return result;
  } catch (error) {
    console.error("renameBatch failed:", error);
    return actionError("unknown");
  }
}

export async function assignTeacher(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireRole("admin");
  const parsed = batchAssignTeacherSchema.safeParse({
    batchId: formString(formData, "batchId"),
    teacherId: formString(formData, "teacherId"),
  });
  if (!parsed.success) return actionError("invalidInput");
  const input = parsed.data;

  try {
    const result = await getDb().transaction(async (tx): Promise<ActionState> => {
      const [batch] = await tx
        .select({ id: batches.id, teacherId: batches.teacherId, courseId: batches.courseId })
        .from(batches)
        .where(eq(batches.id, input.batchId))
        .limit(1);
      if (!batch) return actionError("batchNotFound");

      // No-op (including keeping a now-inactive teacher selected) is not an error.
      if (batch.teacherId === input.teacherId) return actionSuccess("teacherAssigned");

      if (input.teacherId && !(await assertAssignableTeacher(tx, input.teacherId))) {
        return actionError("teacherNotFound");
      }

      await tx
        .update(batches)
        .set({ teacherId: input.teacherId, updatedAt: new Date() })
        .where(eq(batches.id, batch.id));

      await writeAudit(tx, {
        actorId: actor.id,
        action: "batch.assign_teacher",
        entityType: "batch",
        entityId: batch.id,
        metadata: {
          courseId: batch.courseId,
          previousTeacherId: batch.teacherId,
          teacherId: input.teacherId,
        },
      });

      return actionSuccess("teacherAssigned");
    });

    if (result.status === "success") revalidateBatches();
    return result;
  } catch (error) {
    console.error("assignTeacher failed:", error);
    return actionError("unknown");
  }
}

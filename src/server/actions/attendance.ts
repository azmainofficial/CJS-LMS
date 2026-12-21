"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { attendance, enrollments } from "@/db/schema";
import { requireTeacherBatch } from "@/lib/dal";
import { isIsoDateString, todayInSchoolTimezone } from "@/lib/dates";

const saveAttendanceSchema = z.object({
  batchId: z.uuid(),
  classDate: z.string().refine(isIsoDateString, "invalidDate"),
  entries: z
    .array(
      z.object({
        studentId: z.uuid(),
        status: z.enum(["present", "absent"]),
      }),
    )
    .min(1)
    .max(200),
});

export type AttendanceActionResult =
  | { ok: true; count: number }
  | { ok: false; error: "invalidInput" | "unknown" };

/**
 * Bulk idempotent attendance upsert on (batchId, studentId, classDate)
 * (docs/08-v1-architecture-blueprint.md §6.7, §6.9, §8 M7).
 */
export async function saveAttendance(input: {
  batchId: string;
  classDate: string;
  entries: { studentId: string; status: "present" | "absent" }[];
}): Promise<AttendanceActionResult> {
  const parsed = saveAttendanceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherBatch(parsed.data.batchId);

  try {
    const db = getDb();
    const studentIds = parsed.data.entries.map((e) => e.studentId);

    // Only accept students actively enrolled in this batch.
    const activeEnrolled = await db
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.batchId, parsed.data.batchId),
          inArray(enrollments.studentId, studentIds),
          isNull(enrollments.removedAt),
        ),
      );
    const activeSet = new Set(activeEnrolled.map((r) => r.studentId));
    const validEntries = parsed.data.entries.filter((e) => activeSet.has(e.studentId));

    if (validEntries.length === 0) return { ok: false, error: "invalidInput" };

    const now = new Date();
    await db.transaction(async (tx) => {
      for (const entry of validEntries) {
        await tx
          .insert(attendance)
          .values({
            batchId: parsed.data.batchId,
            studentId: entry.studentId,
            classDate: parsed.data.classDate,
            status: entry.status,
            markedBy: actor.id,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [attendance.batchId, attendance.studentId, attendance.classDate],
            set: {
              status: entry.status,
              markedBy: actor.id,
              updatedAt: now,
            },
          });
      }
    });

    revalidatePath(`/teacher/batches/${parsed.data.batchId}`);
    revalidatePath(`/teacher/batches/${parsed.data.batchId}/attendance`);
    return { ok: true, count: validEntries.length };
  } catch (error) {
    console.error("saveAttendance failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const markAbsentSchema = z.object({
  batchId: z.uuid(),
  studentId: z.uuid(),
  classDate: z.string().refine(isIsoDateString, "invalidDate").optional(),
});

/** One-click "Mark absent" from the teacher class overview (defaults to today in Asia/Dhaka). */
export async function markAbsent(input: {
  batchId: string;
  studentId: string;
  classDate?: string;
}): Promise<AttendanceActionResult> {
  const parsed = markAbsentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  return saveAttendance({
    batchId: parsed.data.batchId,
    classDate: parsed.data.classDate ?? todayInSchoolTimezone(),
    entries: [{ studentId: parsed.data.studentId, status: "absent" }],
  });
}

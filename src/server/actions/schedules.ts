"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { batches, missions, missionSchedules } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireTeacherBatch } from "@/lib/dal";
import { parseScheduleInput } from "@/lib/schedule-utils";
import { applyDueMissionSchedulesForBatch } from "@/lib/schedules";

const setScheduleSchema = z.object({
  batchId: z.uuid(),
  missionId: z.uuid(),
  unlockAt: z.string().min(1),
});

const clearScheduleSchema = z.object({
  batchId: z.uuid(),
  missionId: z.uuid(),
});

export async function setMissionSchedule(input: {
  batchId: string;
  missionId: string;
  unlockAt: string;
}): Promise<{ ok: true } | { ok: false; error: "invalidInput" | "notFound" | "unknown" }> {
  const parsed = setScheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const unlockDate = parseScheduleInput(parsed.data.unlockAt);
  if (!unlockDate) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherBatch(parsed.data.batchId);

  try {
    const db = getDb();
    const [batch] = await db
      .select({ id: batches.id, courseId: batches.courseId })
      .from(batches)
      .where(eq(batches.id, parsed.data.batchId))
      .limit(1);
    if (!batch) return { ok: false, error: "notFound" };

    const [mission] = await db
      .select({ id: missions.id })
      .from(missions)
      .where(
        and(
          eq(missions.id, parsed.data.missionId),
          eq(missions.courseId, batch.courseId),
          eq(missions.status, "published"),
        ),
      )
      .limit(1);
    if (!mission) return { ok: false, error: "notFound" };

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .insert(missionSchedules)
        .values({
          batchId: batch.id,
          missionId: mission.id,
          unlockAt: unlockDate,
          createdBy: actor.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [missionSchedules.batchId, missionSchedules.missionId],
          set: {
            unlockAt: unlockDate,
            createdBy: actor.id,
            updatedAt: now,
          },
        });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.schedule_set",
        entityType: "mission_schedules",
        entityId: `${batch.id}:${mission.id}`,
        metadata: { batchId: batch.id, missionId: mission.id, unlockAt: unlockDate.toISOString() },
      });
    });

    // If the scheduled time is already due, immediately unlock for active students!
    if (unlockDate <= new Date()) {
      await applyDueMissionSchedulesForBatch(batch.id);
    }

    revalidatePath(`/teacher/batches/${batch.id}`);
    revalidatePath(`/teacher/batches/${batch.id}/schedule`);
    revalidatePath("/student");
    return { ok: true };
  } catch (error) {
    console.error("setMissionSchedule failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export async function clearMissionSchedule(input: {
  batchId: string;
  missionId: string;
}): Promise<{ ok: true } | { ok: false; error: "invalidInput" | "unknown" }> {
  const parsed = clearScheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const actor = await requireTeacherBatch(parsed.data.batchId);

  try {
    await getDb().transaction(async (tx) => {
      await tx
        .delete(missionSchedules)
        .where(
          and(
            eq(missionSchedules.batchId, parsed.data.batchId),
            eq(missionSchedules.missionId, parsed.data.missionId),
          ),
        );

      await writeAudit(tx, {
        actorId: actor.id,
        action: "mission.schedule_clear",
        entityType: "mission_schedules",
        entityId: `${parsed.data.batchId}:${parsed.data.missionId}`,
        metadata: { batchId: parsed.data.batchId, missionId: parsed.data.missionId },
      });
    });

    revalidatePath(`/teacher/batches/${parsed.data.batchId}`);
    revalidatePath(`/teacher/batches/${parsed.data.batchId}/schedule`);
    return { ok: true };
  } catch (error) {
    console.error("clearMissionSchedule failed:", error);
    return { ok: false, error: "unknown" };
  }
}

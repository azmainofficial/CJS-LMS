"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  badges,
  batches,
  enrollments,
  notifications,
  studentBadges,
  users,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/dal";

const awardBadgeSchema = z.object({
  studentId: z.uuid(),
  badgeId: z.uuid(),
  note: z.string().trim().max(200).optional().default(""),
});

export type AwardBadgeResult =
  | { ok: true; alreadyHadBadge: boolean }
  | { ok: false; error: "invalidInput" | "forbidden" | "badgeNotFound" | "unknown" };

/**
 * Teacher/Admin preset badge award (docs/08 §6.9, §8 M6).
 * Idempotent: each badge can be earned once per student.
 */
export async function awardBadge(input: {
  studentId: string;
  badgeId: string;
  note?: string;
}): Promise<AwardBadgeResult> {
  const actor = await requireRole("teacher", "admin");
  const parsed = awardBadgeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    const result = await getDb().transaction(async (tx): Promise<AwardBadgeResult> => {
      const [targetStudent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, parsed.data.studentId), eq(users.role, "student")))
        .limit(1);
      if (!targetStudent) return { ok: false, error: "forbidden" };

      if (actor.role === "teacher") {
        const [sharedBatch] = await tx
          .select({ id: batches.id })
          .from(enrollments)
          .innerJoin(batches, eq(enrollments.batchId, batches.id))
          .where(
            and(
              eq(enrollments.studentId, parsed.data.studentId),
              eq(batches.teacherId, actor.id),
              isNull(enrollments.removedAt),
            ),
          )
          .limit(1);
        if (!sharedBatch) return { ok: false, error: "forbidden" };
      }

      const [badge] = await tx
        .select()
        .from(badges)
        .where(
          actor.role === "teacher"
            ? and(
                eq(badges.id, parsed.data.badgeId),
                eq(badges.isActive, true),
                eq(badges.category, "teacher"),
              )
            : and(eq(badges.id, parsed.data.badgeId), eq(badges.isActive, true)),
        )
        .limit(1);
      if (!badge) return { ok: false, error: "badgeNotFound" };

      const inserted = await tx
        .insert(studentBadges)
        .values({
          studentId: parsed.data.studentId,
          badgeId: badge.id,
          awardedBy: actor.id,
          note: parsed.data.note || null,
        })
        .onConflictDoNothing({
          target: [studentBadges.studentId, studentBadges.badgeId],
        })
        .returning({ id: studentBadges.id });

      if (inserted.length === 0) {
        return { ok: true, alreadyHadBadge: true };
      }

      await tx.insert(notifications).values({
        userId: parsed.data.studentId,
        type: "badge_awarded",
        data: {
          badgeId: badge.id,
          badgeTitleEn: badge.titleEn,
          badgeTitleBn: badge.titleBn,
        },
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "reward.award_badge",
        entityType: "student_badge",
        entityId: inserted[0].id,
        metadata: {
          studentId: parsed.data.studentId,
          badgeId: badge.id,
          badgeCode: badge.code,
        },
      });

      return { ok: true, alreadyHadBadge: false };
    });

    if (result.ok) {
      revalidatePath("/student");
      revalidatePath("/student/notifications");
      revalidatePath("/teacher");
    }
    return result;
  } catch (error) {
    console.error("awardBadge failed:", error);
    return { ok: false, error: "unknown" };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  batches,
  coinEvents,
  enrollments,
  notifications,
  studentAvatarItems,
  systemSettings,
  users,
  xpEvents,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/dal";
import {
  SHOP_ITEM_MAP,
  economySettingsSchema,
  getShopItemPrice,
  type EconomySettings,
} from "@/lib/economy";
import { ECONOMY_SETTINGS_KEY, getEconomySettings } from "@/lib/economy-store";
import { progressToNextLevel } from "@/lib/levels";

export type PurchaseItemResult =
  | { ok: true; remainingCoins: number }
  | {
      ok: false;
      error: "invalidItem" | "alreadyOwned" | "insufficientCoins" | "unknown";
    };

/**
 * Atomic Avatar Shop purchase using learning-earned coins.
 * Guarantees balance >= 0 inside a single DB transaction (`users.coins >= price`).
 */
export async function purchaseAvatarItem(itemId: string): Promise<PurchaseItemResult> {
  const student = await requireRole("student");
  const shopItem = SHOP_ITEM_MAP.get(itemId);
  if (!shopItem) return { ok: false, error: "invalidItem" };

  try {
    const res = await getDb().transaction(async (tx): Promise<PurchaseItemResult> => {
      const settings = await getEconomySettings(tx);
      const price = getShopItemPrice(settings, itemId);

      // Already unlocked via XP level or already owned?
      const { level } = progressToNextLevel(student.xp);
      if (level >= shopItem.unlockLevel) {
        return { ok: false, error: "alreadyOwned" };
      }

      const [existing] = await tx
        .select({ id: studentAvatarItems.id })
        .from(studentAvatarItems)
        .where(
          and(
            eq(studentAvatarItems.studentId, student.id),
            eq(studentAvatarItems.itemId, itemId),
          ),
        )
        .limit(1);
      if (existing) return { ok: false, error: "alreadyOwned" };

      // Atomic balance debit: only succeeds if coins >= price
      const [debited] = await tx
        .update(users)
        .set({
          coins: sql`${users.coins} - ${price}`,
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, student.id), gte(users.coins, price)))
        .returning({ coins: users.coins });

      if (!debited) return { ok: false, error: "insufficientCoins" };

      await tx.insert(coinEvents).values({
        studentId: student.id,
        amount: -price,
        reason: "shop_purchase",
        refId: itemId,
      });

      await tx.insert(studentAvatarItems).values({
        studentId: student.id,
        itemId,
        source: "purchase",
      });

      return { ok: true, remainingCoins: debited.coins };
    });

    if (res.ok) {
      revalidatePath("/student");
      revalidatePath("/student/shop");
      revalidatePath("/student/avatar");
    }
    return res;
  } catch (error) {
    console.error("purchaseAvatarItem failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const teacherAwardSchema = z.object({
  studentId: z.uuid(),
  kind: z.enum(["coins", "xp", "gift"]),
  amount: z.coerce.number().int().positive().optional(),
  itemId: z.string().trim().optional(),
  note: z.string().trim().max(200).optional().default(""),
});

export type TeacherAwardResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalidInput"
        | "forbidden"
        | "notFound"
        | "alreadyOwned"
        | "amountTooHigh"
        | "unknown";
    };

/**
 * Teacher/Admin Awards: grant bonus Coins, bonus XP, or Gift an Avatar Item to a student.
 * Strictly RBAC-scoped so teachers can only award students in their assigned batches.
 */
export async function grantTeacherAward(input: {
  studentId: string;
  kind: "coins" | "xp" | "gift";
  amount?: number;
  itemId?: string;
  note?: string;
}): Promise<TeacherAwardResult> {
  const actor = await requireRole("teacher", "admin");
  const parsed = teacherAwardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    const res = await getDb().transaction(async (tx): Promise<TeacherAwardResult> => {
      const [target] = await tx
        .select({ id: users.id, xp: users.xp })
        .from(users)
        .where(and(eq(users.id, parsed.data.studentId), eq(users.role, "student")))
        .limit(1);
      if (!target) return { ok: false, error: "notFound" };

      if (actor.role === "teacher") {
        const [ownedBatch] = await tx
          .select({ id: batches.id })
          .from(enrollments)
          .innerJoin(batches, eq(enrollments.batchId, batches.id))
          .where(
            and(
              eq(enrollments.studentId, target.id),
              eq(batches.teacherId, actor.id),
              isNull(enrollments.removedAt),
            ),
          )
          .limit(1);
        if (!ownedBatch) return { ok: false, error: "forbidden" };
      }

      const settings = await getEconomySettings(tx);
      const noteText = parsed.data.note.trim() || null;
      const now = new Date();

      if (parsed.data.kind === "coins") {
        const amt = parsed.data.amount ?? 0;
        if (amt <= 0) return { ok: false, error: "invalidInput" };
        if (amt > settings.teacherAwardMaxCoins) {
          return { ok: false, error: "amountTooHigh" };
        }

        await tx.insert(coinEvents).values({
          studentId: target.id,
          amount: amt,
          reason: "teacher_award",
          awardedBy: actor.id,
          note: noteText,
        });

        await tx
          .update(users)
          .set({ coins: sql`${users.coins} + ${amt}`, updatedAt: now })
          .where(eq(users.id, target.id));

        await tx.insert(notifications).values({
          userId: target.id,
          type: "coins_awarded",
          data: {
            amount: String(amt),
            note: noteText ?? "",
          },
        });

        await writeAudit(tx, {
          actorId: actor.id,
          action: "reward.award_coins",
          entityType: "user",
          entityId: target.id,
          metadata: { amount: amt, note: noteText },
        });

        return { ok: true };
      }

      if (parsed.data.kind === "xp") {
        const amt = parsed.data.amount ?? 0;
        if (amt <= 0) return { ok: false, error: "invalidInput" };
        if (amt > settings.teacherBonusMaxXp) {
          return { ok: false, error: "amountTooHigh" };
        }

        await tx.insert(xpEvents).values({
          studentId: target.id,
          amount: amt,
          reason: "teacher_bonus",
          awardedBy: actor.id,
        });

        await tx
          .update(users)
          .set({ xp: sql`${users.xp} + ${amt}`, updatedAt: now })
          .where(eq(users.id, target.id));

        await writeAudit(tx, {
          actorId: actor.id,
          action: "reward.award_xp",
          entityType: "user",
          entityId: target.id,
          metadata: { amount: amt, note: noteText },
        });

        return { ok: true };
      }

      // Gift an Avatar Item
      const itemId = parsed.data.itemId ?? "";
      const shopItem = SHOP_ITEM_MAP.get(itemId);
      if (!shopItem) return { ok: false, error: "invalidInput" };

      const inserted = await tx
        .insert(studentAvatarItems)
        .values({
          studentId: target.id,
          itemId,
          source: "gift",
          awardedBy: actor.id,
          note: noteText,
        })
        .onConflictDoNothing({
          target: [studentAvatarItems.studentId, studentAvatarItems.itemId],
        })
        .returning({ id: studentAvatarItems.id });

      if (inserted.length === 0) {
        return { ok: false, error: "alreadyOwned" };
      }

      await tx.insert(notifications).values({
        userId: target.id,
        type: "item_gifted",
        data: {
          itemId,
          note: noteText ?? "",
        },
      });

      await writeAudit(tx, {
        actorId: actor.id,
        action: "reward.gift_avatar_item",
        entityType: "student_avatar_items",
        entityId: `${target.id}:${itemId}`,
        metadata: { studentId: target.id, itemId, note: noteText },
      });

      return { ok: true };
    });

    if (res.ok) {
      revalidatePath("/teacher");
      revalidatePath("/student");
      revalidatePath("/student/shop");
      revalidatePath("/student/avatar");
      revalidatePath("/student/notifications");
    }
    return res;
  } catch (error) {
    console.error("grantTeacherAward failed:", error);
    return { ok: false, error: "unknown" };
  }
}

export async function updateEconomySettings(
  input: EconomySettings,
): Promise<{ ok: true } | { ok: false; error: "invalidInput" | "unknown" }> {
  const admin = await requireRole("admin");
  const parsed = economySettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    await getDb().transaction(async (tx) => {
      const now = new Date();
      await tx
        .insert(systemSettings)
        .values({
          key: ECONOMY_SETTINGS_KEY,
          value: parsed.data,
          updatedBy: admin.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: systemSettings.key,
          set: {
            value: parsed.data,
            updatedBy: admin.id,
            updatedAt: now,
          },
        });

      await writeAudit(tx, {
        actorId: admin.id,
        action: "settings.update_economy",
        entityType: "system_settings",
        entityId: ECONOMY_SETTINGS_KEY,
        metadata: parsed.data,
      });
    });

    revalidatePath("/admin/settings");
    revalidatePath("/student/shop");
    return { ok: true };
  } catch (error) {
    console.error("updateEconomySettings failed:", error);
    return { ok: false, error: "unknown" };
  }
}

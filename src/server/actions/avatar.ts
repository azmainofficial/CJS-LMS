"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireRole } from "@/lib/dal";
import { getOwnedAvatarItemIds } from "@/lib/economy-store";
import { progressToNextLevel } from "@/lib/levels";
import {
  avatarConfigSchema,
  findLockedAvatarItem,
  type AvatarConfig,
} from "@/lib/validation/avatar";

export type UpdateAvatarResult =
  | { ok: true }
  | { ok: false; error: "invalidInput" | "lockedItem" | "unknown" };

/**
 * Updates a student's avatar config (docs/04, docs/08 §6.9, §8 M6).
 * Strictly validated against `AVATAR_CATALOG`, the student's XP level,
 * and owned items (purchased in Avatar Shop or gifted by a teacher).
 */
export async function updateAvatar(input: AvatarConfig): Promise<UpdateAvatarResult> {
  const student = await requireRole("student");
  const parsed = avatarConfigSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  const { level } = progressToNextLevel(student.xp);
  const ownedIds = await getOwnedAvatarItemIds(student.id);
  const locked = findLockedAvatarItem(parsed.data, level, ownedIds);
  if (locked) return { ok: false, error: "lockedItem" };

  try {
    await getDb()
      .update(users)
      .set({ avatar: parsed.data, updatedAt: new Date() })
      .where(eq(users.id, student.id));

    revalidatePath("/student");
    revalidatePath("/student/avatar");
    return { ok: true };
  } catch (error) {
    console.error("updateAvatar failed:", error);
    return { ok: false, error: "unknown" };
  }
}

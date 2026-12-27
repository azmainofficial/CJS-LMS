import "server-only";

import { eq } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import { studentAvatarItems, systemSettings } from "@/db/schema";
import { normalizeEconomySettings, type EconomySettings } from "./economy";

export const ECONOMY_SETTINGS_KEY = "economy";

/** Loads admin-configured economy rates & shop prices (falls back to safe defaults). */
export async function getEconomySettings(tx?: DbTransaction): Promise<EconomySettings> {
  const db = tx ?? getDb();
  const [row] = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, ECONOMY_SETTINGS_KEY))
    .limit(1);
  return normalizeEconomySettings(row?.value);
}

/** Returns the set of avatar item IDs owned by a student via shop purchase or teacher gift. */
export async function getOwnedAvatarItemIds(
  studentId: string,
  tx?: DbTransaction,
): Promise<Set<string>> {
  const db = tx ?? getDb();
  const rows = await db
    .select({ itemId: studentAvatarItems.itemId })
    .from(studentAvatarItems)
    .where(eq(studentAvatarItems.studentId, studentId));
  return new Set(rows.map((r) => r.itemId));
}

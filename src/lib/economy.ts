import { z } from "zod";
import { AVATAR_UNLOCK_LEVELS } from "@/db/seed-data/avatar-catalog";

export type ShopCategory = "skin" | "face" | "hairColor" | "outfit" | "accessory" | "backGear" | "backdrop";

export interface ShopItemDefinition {
  id: string;
  category: ShopCategory;
  /** Default placeholder coin price — editable by Admin on /admin/settings. */
  defaultPrice: number;
  /** XP level that also unlocks this item automatically. */
  unlockLevel: number;
}

/**
 * Curated Avatar Shop items (same stable IDs as `AVATAR_CATALOG`).
 * Students can unlock them either by reaching their XP level, buying them
 * with learning-earned coins, or receiving them as a Teacher Gift!
 */
export const SHOP_ITEMS: readonly ShopItemDefinition[] = [
  { id: "skin-10", category: "skin", defaultPrice: 15, unlockLevel: AVATAR_UNLOCK_LEVELS["skin-10"] ?? 2 },
  { id: "face-cyber", category: "face", defaultPrice: 15, unlockLevel: AVATAR_UNLOCK_LEVELS["face-cyber"] ?? 2 },
  { id: "silver", category: "hairColor", defaultPrice: 15, unlockLevel: AVATAR_UNLOCK_LEVELS.silver ?? 2 },
  { id: "visor-1", category: "accessory", defaultPrice: 20, unlockLevel: AVATAR_UNLOCK_LEVELS["visor-1"] ?? 2 },
  { id: "wings-1", category: "backGear", defaultPrice: 25, unlockLevel: AVATAR_UNLOCK_LEVELS["wings-1"] ?? 2 },
  { id: "outfit-10", category: "outfit", defaultPrice: 35, unlockLevel: AVATAR_UNLOCK_LEVELS["outfit-10"] ?? 3 },
  { id: "crown-1", category: "accessory", defaultPrice: 40, unlockLevel: AVATAR_UNLOCK_LEVELS["crown-1"] ?? 3 },
  { id: "shield-1", category: "backGear", defaultPrice: 35, unlockLevel: AVATAR_UNLOCK_LEVELS["shield-1"] ?? 3 },
  { id: "gold", category: "backdrop", defaultPrice: 30, unlockLevel: AVATAR_UNLOCK_LEVELS.gold ?? 3 },
] as const;

export const SHOP_ITEM_MAP = new Map<string, ShopItemDefinition>(
  SHOP_ITEMS.map((item) => [item.id, item]),
);

const DEFAULT_ITEM_PRICES: Record<string, number> = Object.fromEntries(
  SHOP_ITEMS.map((item) => [item.id, item.defaultPrice]),
);

export const economySettingsSchema = z.object({
  /** Placeholder defaults — Admin edits real values in /admin/settings (v2 decision #2). */
  missionApprovedCoins: z.coerce.number().int().min(0).max(500),
  firstTryQuizCoins: z.coerce.number().int().min(0).max(200),
  teacherAwardMaxCoins: z.coerce.number().int().min(1).max(200),
  teacherBonusMaxXp: z.coerce.number().int().min(5).max(500),
  itemPrices: z.record(z.string(), z.coerce.number().int().min(1).max(1000)),
});

export type EconomySettings = z.infer<typeof economySettingsSchema>;

export const DEFAULT_ECONOMY_SETTINGS: EconomySettings = {
  missionApprovedCoins: 10,
  firstTryQuizCoins: 3,
  teacherAwardMaxCoins: 25,
  teacherBonusMaxXp: 50,
  itemPrices: { ...DEFAULT_ITEM_PRICES },
};

export function normalizeEconomySettings(raw: unknown): EconomySettings {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_ECONOMY_SETTINGS,
      itemPrices: { ...DEFAULT_ITEM_PRICES },
    };
  }
  const candidate = raw as Partial<EconomySettings>;
  const mergedPrices: Record<string, number> = { ...DEFAULT_ITEM_PRICES };
  if (candidate.itemPrices && typeof candidate.itemPrices === "object") {
    for (const item of SHOP_ITEMS) {
      const val = Number(candidate.itemPrices[item.id]);
      if (Number.isInteger(val) && val >= 1 && val <= 1000) {
        mergedPrices[item.id] = val;
      }
    }
  }
  const parsed = economySettingsSchema.safeParse({
    missionApprovedCoins:
      candidate.missionApprovedCoins ?? DEFAULT_ECONOMY_SETTINGS.missionApprovedCoins,
    firstTryQuizCoins:
      candidate.firstTryQuizCoins ?? DEFAULT_ECONOMY_SETTINGS.firstTryQuizCoins,
    teacherAwardMaxCoins:
      candidate.teacherAwardMaxCoins ?? DEFAULT_ECONOMY_SETTINGS.teacherAwardMaxCoins,
    teacherBonusMaxXp:
      candidate.teacherBonusMaxXp ?? DEFAULT_ECONOMY_SETTINGS.teacherBonusMaxXp,
    itemPrices: mergedPrices,
  });
  return parsed.success
    ? parsed.data
    : {
        ...DEFAULT_ECONOMY_SETTINGS,
        itemPrices: { ...DEFAULT_ITEM_PRICES },
      };
}

export function getShopItemPrice(settings: EconomySettings, itemId: string): number {
  const def = SHOP_ITEM_MAP.get(itemId);
  if (!def) return 0;
  return settings.itemPrices[itemId] ?? def.defaultPrice;
}

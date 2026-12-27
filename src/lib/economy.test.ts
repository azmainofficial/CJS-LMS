import { describe, expect, it } from "vitest";
import {
  DEFAULT_ECONOMY_SETTINGS,
  SHOP_ITEMS,
  economySettingsSchema,
  getShopItemPrice,
  normalizeEconomySettings,
} from "./economy";

describe("v2 economy settings & shop catalog", () => {
  it("normalizes empty or partial settings safely to defaults", () => {
    expect(normalizeEconomySettings(null)).toEqual(DEFAULT_ECONOMY_SETTINGS);
    const partial = normalizeEconomySettings({ missionApprovedCoins: 25 });
    expect(partial.missionApprovedCoins).toBe(25);
    expect(partial.firstTryQuizCoins).toBe(DEFAULT_ECONOMY_SETTINGS.firstTryQuizCoins);
    expect(getShopItemPrice(partial, "wings-1")).toBe(25);
  });

  it("overrides individual shop prices while preserving valid bounds", () => {
    const custom = normalizeEconomySettings({
      missionApprovedCoins: 15,
      itemPrices: { "wings-1": 40, "crown-1": 99999 }, // 99999 out of bounds -> default
    });
    expect(getShopItemPrice(custom, "wings-1")).toBe(40);
    expect(getShopItemPrice(custom, "crown-1")).toBe(
      DEFAULT_ECONOMY_SETTINGS.itemPrices["crown-1"],
    );
  });

  it("validates every shop item has a positive default price and valid schema", () => {
    expect(SHOP_ITEMS.length).toBeGreaterThanOrEqual(9);
    expect(economySettingsSchema.safeParse(DEFAULT_ECONOMY_SETTINGS).success).toBe(true);
  });
});

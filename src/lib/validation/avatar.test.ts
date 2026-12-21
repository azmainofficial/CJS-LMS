import { describe, expect, it } from "vitest";
import {
  AVATAR_PRESETS,
  DEFAULT_AVATAR,
  avatarConfigSchema,
  findLockedAvatarItem,
  normalizeAvatar,
} from "./avatar";

describe("avatar validation & XP unlock rules", () => {
  it("normalizes legacy 4-field JSONB rows cleanly", () => {
    const legacy = {
      skin: "skin-3" as const,
      hair: "hair-2" as const,
      outfit: "outfit-5" as const,
      accessory: "cap-1" as const,
    };
    expect(normalizeAvatar(legacy)).toEqual({
      ...DEFAULT_AVATAR,
      ...legacy,
    });
  });

  it("falls back to DEFAULT_AVATAR on null or invalid values", () => {
    expect(normalizeAvatar(null)).toEqual(DEFAULT_AVATAR);
    expect(
      normalizeAvatar({ skin: "not-a-skin" as never }),
    ).toEqual(DEFAULT_AVATAR);
  });

  it("accepts all new customization layers in avatarConfigSchema", () => {
    const full = {
      skin: "skin-9",
      face: "face-star",
      hair: "hair-9",
      hairColor: "teal",
      outfit: "outfit-7",
      accessory: "goggles-1",
      backGear: "jetpack-1",
      backdrop: "space",
    };
    expect(avatarConfigSchema.safeParse(full).success).toBe(true);
  });

  it("keeps all quick-start presets unlocked at Level 1", () => {
    for (const preset of AVATAR_PRESETS) {
      expect(avatarConfigSchema.safeParse(preset.config).success).toBe(true);
      expect(findLockedAvatarItem(preset.config, 1)).toBeNull();
    }
  });

  it("enforces Level 2 and Level 3 XP unlocks", () => {
    const lv2Look = { ...DEFAULT_AVATAR, backGear: "wings-1" as const };
    expect(findLockedAvatarItem(lv2Look, 1)).toEqual({
      itemId: "wings-1",
      requiredLevel: 2,
    });
    expect(findLockedAvatarItem(lv2Look, 2)).toBeNull();

    const lv3Look = { ...DEFAULT_AVATAR, accessory: "crown-1" as const };
    expect(findLockedAvatarItem(lv3Look, 2)).toEqual({
      itemId: "crown-1",
      requiredLevel: 3,
    });
    expect(findLockedAvatarItem(lv3Look, 3)).toBeNull();
  });
});

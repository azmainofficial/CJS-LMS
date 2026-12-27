import { z } from "zod";
import {
  AVATAR_CATALOG,
  getRequiredLevel,
  isItemUnlocked,
} from "@/db/seed-data/avatar-catalog";

export const avatarConfigSchema = z.object({
  skin: z.enum(AVATAR_CATALOG.skins),
  face: z.enum(AVATAR_CATALOG.faces).default("face-happy"),
  hair: z.enum(AVATAR_CATALOG.hairs),
  hairColor: z.enum(AVATAR_CATALOG.hairColors).default("jet"),
  outfit: z.enum(AVATAR_CATALOG.outfits),
  accessory: z.enum(AVATAR_CATALOG.accessories).nullable(),
  backGear: z.enum(AVATAR_CATALOG.backGears).nullable().default(null),
  backdrop: z.enum(AVATAR_CATALOG.backdrops).default("sky"),
});

export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

/** Default stored in `users.avatar` (backward-compatible with legacy 4-key JSONB rows). */
export const DEFAULT_AVATAR: AvatarConfig = {
  skin: "skin-1",
  face: "face-happy",
  hair: "hair-1",
  hairColor: "jet",
  outfit: "outfit-1",
  accessory: null,
  backGear: null,
  backdrop: "sky",
};

/**
 * Safely normalizes any stored `users.avatar` JSONB object (including legacy rows
 * that only contain `{ skin, hair, outfit, accessory }`) into a complete `AvatarConfig`.
 */
export function normalizeAvatar(input?: Partial<AvatarConfig> | null): AvatarConfig {
  if (!input) return { ...DEFAULT_AVATAR };
  const parsed = avatarConfigSchema.safeParse({
    ...DEFAULT_AVATAR,
    ...input,
  });
  return parsed.success ? parsed.data : { ...DEFAULT_AVATAR };
}

/**
 * Checks that every selected item in `config` is unlocked at `studentLevel`
 * or explicitly owned by the student (via Avatar Shop purchase or Teacher Gift).
 * Returns the first locked item ID and its required level, or `null` if all valid.
 */
export function findLockedAvatarItem(
  config: AvatarConfig,
  studentLevel: number,
  ownedItemIds?: ReadonlySet<string>,
): { itemId: string; requiredLevel: number } | null {
  const candidates: (string | null)[] = [
    config.skin,
    config.face,
    config.hair,
    config.hairColor,
    config.outfit,
    config.accessory,
    config.backGear,
    config.backdrop,
  ];
  for (const item of candidates) {
    if (
      item &&
      !isItemUnlocked(item, studentLevel) &&
      !(ownedItemIds && ownedItemIds.has(item))
    ) {
      return { itemId: item, requiredLevel: getRequiredLevel(item) };
    }
  }
  return null;
}

/** Curated 1-click Level-1 starter STEM presets for quick inspiration. */
export const AVATAR_PRESETS: readonly {
  id: "robo-builder" | "space-cadet" | "circuit-ninja" | "lab-genius" | "og-classic";
  config: AvatarConfig;
}[] = [
  {
    id: "robo-builder",
    config: {
      skin: "skin-3",
      face: "face-excited",
      hair: "hair-4",
      hairColor: "jet",
      outfit: "outfit-1",
      accessory: "goggles-1",
      backGear: "pack-1",
      backdrop: "lab",
    },
  },
  {
    id: "space-cadet",
    config: {
      skin: "skin-2",
      face: "face-star",
      hair: "hair-5",
      hairColor: "violet",
      outfit: "outfit-3",
      accessory: "antenna-1",
      backGear: "jetpack-1",
      backdrop: "space",
    },
  },
  {
    id: "circuit-ninja",
    config: {
      skin: "skin-5",
      face: "face-cool",
      hair: "hair-6",
      hairColor: "teal",
      outfit: "outfit-7",
      accessory: "shades-1",
      backGear: "cape-1",
      backdrop: "circuit",
    },
  },
  {
    id: "lab-genius",
    config: {
      skin: "skin-4",
      face: "face-focused",
      hair: "hair-9",
      hairColor: "navy",
      outfit: "outfit-2",
      accessory: "glasses-1",
      backGear: "drone-1",
      backdrop: "meadow",
    },
  },
  {
    id: "og-classic",
    config: {
      skin: "skin-9",
      face: "face-happy",
      hair: "hair-1",
      hairColor: "chestnut",
      outfit: "outfit-4",
      accessory: "cap-1",
      backGear: "pack-1",
      backdrop: "sky",
    },
  },
];

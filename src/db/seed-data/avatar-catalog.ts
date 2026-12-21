/**
 * Expanded v1 avatar catalog (docs/04-avatars-gamification-and-economy.md).
 * - Zero coins / shop in v1: >85% of items are free starter items (Level 1),
 *   and a handful of epic items unlock automatically as students gain XP levels!
 * - Only items listed here may be saved to `users.avatar`.
 */
export const AVATAR_CATALOG = {
  skins: [
    "skin-1",
    "skin-2",
    "skin-3",
    "skin-4",
    "skin-5",
    "skin-6",
    "skin-7",
    "skin-8",
    "skin-9",
    "skin-10",
  ],
  faces: [
    "face-happy",
    "face-wink",
    "face-star",
    "face-cool",
    "face-excited",
    "face-focused",
    "face-cat",
    "face-cyber",
  ],
  hairs: [
    "hair-1",
    "hair-2",
    "hair-3",
    "hair-4",
    "hair-5",
    "hair-6",
    "hair-7",
    "hair-8",
    "hair-9",
    "hair-10",
  ],
  hairColors: [
    "jet",
    "espresso",
    "chestnut",
    "honey",
    "auburn",
    "navy",
    "teal",
    "violet",
    "coral",
    "silver",
  ],
  outfits: [
    "outfit-1",
    "outfit-2",
    "outfit-3",
    "outfit-4",
    "outfit-5",
    "outfit-6",
    "outfit-7",
    "outfit-8",
    "outfit-9",
    "outfit-10",
  ],
  accessories: [
    "glasses-1",
    "cap-1",
    "headphones-1",
    "goggles-1",
    "shades-1",
    "antenna-1",
    "beanie-1",
    "visor-1",
    "crown-1",
  ],
  backGears: [
    "pack-1",
    "jetpack-1",
    "cape-1",
    "wings-1",
    "drone-1",
    "shield-1",
  ],
  backdrops: [
    "sky",
    "lab",
    "space",
    "sunset",
    "circuit",
    "meadow",
    "candy",
    "gold",
  ],
} as const;

/**
 * Optional XP-level progression unlocks (items not listed default to Level 1 starter).
 * Enforced on both client UI and server action (`updateAvatar`).
 */
export const AVATAR_UNLOCK_LEVELS: Readonly<Record<string, number>> = {
  // Level 2 unlocks (100+ XP)
  "skin-10": 2,
  "face-cyber": 2,
  silver: 2,
  "visor-1": 2,
  "wings-1": 2,
  // Level 3 unlocks (250+ XP)
  "outfit-10": 3,
  "crown-1": 3,
  "shield-1": 3,
  gold: 3,
};

export function getRequiredLevel(itemId: string | null | undefined): number {
  if (!itemId) return 1;
  return AVATAR_UNLOCK_LEVELS[itemId] ?? 1;
}

export function isItemUnlocked(
  itemId: string | null | undefined,
  studentLevel: number,
): boolean {
  return studentLevel >= getRequiredLevel(itemId);
}

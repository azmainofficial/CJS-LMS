/**
 * XP → level curve (D8). Triangular:
 * L1 = 0, L2 = 100, L3 = 300, L4 = 600, L5 = 1000 …
 */
export const LEVEL_BASE_XP = 50;

/** Total XP required to reach `level` (level 1 = 0). */
export function xpForLevel(level: number): number {
  return LEVEL_BASE_XP * (level - 1) * level; // L1 0, L2 100, L3 300, L4 600, L5 1000
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export function progressToNextLevel(xp: number) {
  const level = levelForXp(xp);
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    start,
    next,
    percent: Math.min(100, Math.round(((xp - start) / (next - start)) * 100)),
  };
}

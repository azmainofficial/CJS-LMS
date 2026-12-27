/**
 * v2.2 (docs/11) — Pure, client-safe helpers for per-batch safe social:
 * preset sticker catalog, Monday-00:00 school-timezone week window, and
 * leaderboard slicing.
 *
 * IMPORTANT: never import the database, `server-only`, or `node:*` here —
 * student community client components bundle this module.
 */

export const STICKER_KEYS = [
  "clap",
  "rocket",
  "bulb",
  "robot",
  "star",
  "fire",
  "trophy",
  "heart",
] as const;

export type ReactionStickerKey = (typeof STICKER_KEYS)[number];

export interface ReactionStickerDefinition {
  readonly key: ReactionStickerKey;
  readonly emoji: string;
}

/** Fixed 8-sticker catalog matching the `reaction_sticker` enum exactly. */
const STICKER_EMOJI: Record<ReactionStickerKey, string> = {
  clap: "👏",
  rocket: "🚀",
  bulb: "💡",
  robot: "🤖",
  star: "⭐",
  fire: "🔥",
  trophy: "🏆",
  heart: "❤️",
};

export const REACTION_STICKERS: readonly ReactionStickerDefinition[] = STICKER_KEYS.map(
  (key) => ({ key, emoji: STICKER_EMOJI[key] }),
);

export function isReactionSticker(value: unknown): value is ReactionStickerKey {
  return typeof value === "string" && (STICKER_KEYS as readonly string[]).includes(value);
}

/** Fresh all-zero sticker count map (keyed by sticker). */
export function emptyStickerCounts(): Record<ReactionStickerKey, number> {
  return {
    clap: 0,
    rocket: 0,
    bulb: 0,
    robot: 0,
    star: 0,
    fire: 0,
    trophy: 0,
    heart: 0,
  };
}

export interface BatchSocialSettings {
  leaderboardEnabled: boolean;
  reactionsEnabled: boolean;
}

/** Absent `batch_settings` row defaults (docs/11): leaderboard OFF, reactions ON. */
export const DEFAULT_BATCH_SOCIAL_SETTINGS: BatchSocialSettings = {
  leaderboardEnabled: false,
  reactionsEnabled: true,
};

export interface BatchLeaderboardRow {
  studentId: string;
  weeklyXp: number;
}

export interface RankedLeaderboardRow extends BatchLeaderboardRow {
  rank: number;
}

export interface BatchLeaderboardSlice {
  top: RankedLeaderboardRow[];
  own: (RankedLeaderboardRow & { inTop: boolean }) | null;
}

/**
 * Sorts by weekly XP descending with a stable `studentId` ascending tie-break,
 * then returns the top N plus the requesting student's own 1-based rank across
 * ALL rows (never exposes bottom rankings).
 */
export function sliceBatchLeaderboard(
  rows: readonly BatchLeaderboardRow[],
  ownStudentId: string,
  topN = 5,
): BatchLeaderboardSlice {
  const limit = Number.isFinite(topN) ? Math.max(0, Math.floor(topN)) : 0;

  const sorted = [...rows].sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    if (a.studentId < b.studentId) return -1;
    if (a.studentId > b.studentId) return 1;
    return 0;
  });

  const ranked: RankedLeaderboardRow[] = sorted.map((row, index) => ({
    studentId: row.studentId,
    weeklyXp: row.weeklyXp,
    rank: index + 1,
  }));

  const top = ranked.slice(0, limit);
  const ownIndex = ranked.findIndex((row) => row.studentId === ownStudentId);
  const own =
    ownIndex >= 0
      ? {
          ...ranked[ownIndex],
          inTop: ownIndex < limit,
        }
      : null;

  return { top, own };
}

/** Capped 0–100 completion percentage for goal progress bars. */
export function progressPercent(completed: number, target: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(target) || target <= 0) return 0;
  if (completed <= 0) return 0;
  const raw = (completed / target) * 100;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_TIMEZONE = "Asia/Dhaka";

/** APP_TIMEZONE (default Asia/Dhaka) without importing Node-only modules. */
export function resolveAppTimeZone(timeZone?: string): string {
  if (timeZone && timeZone.trim().length > 0) return timeZone;
  const envValue = typeof process !== "undefined" ? process.env?.APP_TIMEZONE : undefined;
  return envValue && envValue.trim().length > 0 ? envValue : DEFAULT_TIMEZONE;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: "year" | "month" | "day" | "hour" | "minute" | "second"): number => {
    const part = parts.find((item) => item.type === type);
    return part ? Number(part.value) : 0;
  };

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
  };
}

/** Offset in ms such that `local wall time = UTC + offset` at `date`. */
function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncatedUtc = date.getTime() - date.getMilliseconds();
  return asUtc - truncatedUtc;
}

/** Converts a wall-clock time in `timeZone` to the corresponding UTC instant. */
function wallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = target;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const offset = timeZoneOffsetMs(new Date(guess), timeZone);
    const next = target - offset;
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

/**
 * Current week window in `APP_TIMEZONE` (default Asia/Dhaka):
 * `[Monday 00:00, next Monday 00:00)`.
 */
export function weekWindow(
  now: Date,
  timeZone: string = resolveAppTimeZone(),
): { start: Date; end: Date } {
  const local = zonedParts(now, timeZone);
  const localDateUtc = Date.UTC(local.year, local.month - 1, local.day);
  const weekday = new Date(localDateUtc).getUTCDay(); // 0 = Sunday … 6 = Saturday
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = new Date(localDateUtc - daysSinceMonday * MS_PER_DAY);
  const nextMonday = new Date(monday.getTime() + 7 * MS_PER_DAY);

  return {
    start: wallTimeToUtc(
      monday.getUTCFullYear(),
      monday.getUTCMonth() + 1,
      monday.getUTCDate(),
      0,
      0,
      0,
      timeZone,
    ),
    end: wallTimeToUtc(
      nextMonday.getUTCFullYear(),
      nextMonday.getUTCMonth() + 1,
      nextMonday.getUTCDate(),
      0,
      0,
      0,
      timeZone,
    ),
  };
}

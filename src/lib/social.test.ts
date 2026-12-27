import { describe, expect, it } from "vitest";
import {
  DEFAULT_BATCH_SOCIAL_SETTINGS,
  REACTION_STICKERS,
  STICKER_KEYS,
  emptyStickerCounts,
  isReactionSticker,
  progressPercent,
  sliceBatchLeaderboard,
  weekWindow,
} from "@/lib/social";

describe("preset sticker catalog", () => {
  it("matches the reaction_sticker enum order, keys and emojis exactly", () => {
    expect(STICKER_KEYS).toEqual([
      "clap",
      "rocket",
      "bulb",
      "robot",
      "star",
      "fire",
      "trophy",
      "heart",
    ]);
    expect(REACTION_STICKERS.map((sticker) => sticker.key)).toEqual([...STICKER_KEYS]);
    expect(REACTION_STICKERS.map((sticker) => sticker.emoji)).toEqual([
      "👏",
      "🚀",
      "💡",
      "🤖",
      "⭐",
      "🔥",
      "🏆",
      "❤️",
    ]);
  });

  it("guards sticker values strictly", () => {
    for (const key of STICKER_KEYS) {
      expect(isReactionSticker(key)).toBe(true);
    }
    expect(isReactionSticker("smile")).toBe(false);
    expect(isReactionSticker("CLAP")).toBe(false);
    expect(isReactionSticker("")).toBe(false);
    expect(isReactionSticker(null)).toBe(false);
    expect(isReactionSticker(undefined)).toBe(false);
    expect(isReactionSticker(3)).toBe(false);
  });

  it("provides zero-filled count maps for every sticker", () => {
    const counts = emptyStickerCounts();
    expect(Object.keys(counts).sort()).toEqual([...STICKER_KEYS].sort());
    expect(Object.values(counts).every((value) => value === 0)).toBe(true);
  });
});

describe("weekWindow", () => {
  const HOUR = 60 * 60 * 1000;

  it("starts Monday 00:00 Asia/Dhaka (Sunday 18:00 UTC) by default", () => {
    // Monday 2026-12-28 00:00 Dhaka = Sunday 2026-12-27 18:00 UTC
    const { start, end } = weekWindow(new Date("2026-12-27T18:00:00.000Z"));
    expect(start.toISOString()).toBe("2026-12-27T18:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-03T18:00:00.000Z");
    expect(end.getTime() - start.getTime()).toBe(7 * 24 * HOUR);
  });

  it("keeps Sunday night (Dhaka) in the week that started the previous Monday", () => {
    // 2026-12-27T17:59:59.999Z = Sunday 23:59:59.999 Dhaka
    const { start, end } = weekWindow(new Date("2026-12-27T17:59:59.999Z"));
    expect(start.toISOString()).toBe("2026-12-20T18:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-27T18:00:00.000Z");
  });

  it("rolls over exactly at Monday 00:00 Dhaka", () => {
    const before = weekWindow(new Date("2026-12-27T17:59:59.999Z"));
    const at = weekWindow(new Date("2026-12-27T18:00:00.000Z"));
    expect(at.start.getTime() - before.start.getTime()).toBe(7 * 24 * HOUR);
    expect(at.start.toISOString()).toBe(before.end.toISOString());
  });

  it("returns the same window for any instant inside the week", () => {
    const monday = weekWindow(new Date("2026-12-27T18:00:00.000Z"));
    const wednesday = weekWindow(new Date("2026-12-30T10:00:00.000Z"));
    const sundayAfternoon = weekWindow(new Date("2027-01-03T12:00:00.000Z"));
    expect(wednesday).toEqual(monday);
    expect(sundayAfternoon).toEqual(monday);
  });

  it("supports an explicit timezone override (UTC)", () => {
    const { start, end } = weekWindow(new Date("2026-12-27T23:30:00.000Z"), "UTC");
    expect(start.toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });
});

describe("sliceBatchLeaderboard", () => {
  const rows = [
    { studentId: "student-a", weeklyXp: 120 },
    { studentId: "student-c", weeklyXp: 80 },
    { studentId: "student-b", weeklyXp: 80 },
    { studentId: "student-d", weeklyXp: 40 },
    { studentId: "student-e", weeklyXp: 10 },
    { studentId: "student-f", weeklyXp: 5 },
    { studentId: "student-g", weeklyXp: 1 },
  ];

  it("returns the top 5 sorted by XP desc with studentId asc tie-breaks", () => {
    const { top } = sliceBatchLeaderboard(rows, "student-a");
    expect(top).toEqual([
      { studentId: "student-a", weeklyXp: 120, rank: 1 },
      { studentId: "student-b", weeklyXp: 80, rank: 2 },
      { studentId: "student-c", weeklyXp: 80, rank: 3 },
      { studentId: "student-d", weeklyXp: 40, rank: 4 },
      { studentId: "student-e", weeklyXp: 10, rank: 5 },
    ]);
  });

  it("reports own rank for a student inside the top 5", () => {
    const { own } = sliceBatchLeaderboard(rows, "student-c");
    expect(own).toEqual({ studentId: "student-c", weeklyXp: 80, rank: 3, inTop: true });
  });

  it("reports own rank for a student outside the top 5 without leaking bottom rows", () => {
    const { top, own } = sliceBatchLeaderboard(rows, "student-f");
    expect(top.map((row) => row.studentId)).toEqual([
      "student-a",
      "student-b",
      "student-c",
      "student-d",
      "student-e",
    ]);
    expect(own).toEqual({ studentId: "student-f", weeklyXp: 5, rank: 6, inTop: false });
  });

  it("returns own = null when the student is not present in rows", () => {
    const { own } = sliceBatchLeaderboard(rows, "student-zzz");
    expect(own).toBeNull();
  });

  it("returns an empty top and null own for empty rows", () => {
    expect(sliceBatchLeaderboard([], "student-a")).toEqual({ top: [], own: null });
  });

  it("honours a custom topN while keeping ranks global", () => {
    const { top, own } = sliceBatchLeaderboard(rows, "student-c", 2);
    expect(top.map((row) => row.studentId)).toEqual(["student-a", "student-b"]);
    expect(own).toEqual({ studentId: "student-c", weeklyXp: 80, rank: 3, inTop: false });
  });

  it("clamps topN to zero safely and does not mutate the input array", () => {
    const originalOrder = rows.map((row) => row.studentId);
    const empty = sliceBatchLeaderboard(rows, "student-a", 0);
    expect(empty.top).toEqual([]);
    expect(empty.own).toEqual({ studentId: "student-a", weeklyXp: 120, rank: 1, inTop: false });
    expect(rows.map((row) => row.studentId)).toEqual(originalOrder);
  });
});

describe("progressPercent", () => {
  it("computes rounded progress and caps at 100", () => {
    expect(progressPercent(0, 10)).toBe(0);
    expect(progressPercent(1, 3)).toBe(33);
    expect(progressPercent(5, 10)).toBe(50);
    expect(progressPercent(10, 10)).toBe(100);
    expect(progressPercent(15, 10)).toBe(100);
  });

  it("handles non-positive or non-finite inputs safely", () => {
    expect(progressPercent(3, 0)).toBe(0);
    expect(progressPercent(-2, 10)).toBe(0);
    expect(progressPercent(Number.NaN, 10)).toBe(0);
  });
});

describe("DEFAULT_BATCH_SOCIAL_SETTINGS", () => {
  it("keeps the leaderboard off by default and reactions on", () => {
    expect(DEFAULT_BATCH_SOCIAL_SETTINGS).toEqual({
      leaderboardEnabled: false,
      reactionsEnabled: true,
    });
  });
});

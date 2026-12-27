/**
 * v2.2 Interactive Mini-Activities (docs/11) — pure, client-safe module.
 *
 * IMPORTANT: imported by both client components and server actions. Never import
 * `@/db`, `server-only`, or any Node-only module here. Only `zod` is allowed.
 *
 * Canonical answer shapes (validated by the exported answer schemas, submitted
 * by `MiniActivityPlayer` to `submitMiniActivityAttempt` and graded server-side):
 *  - matching:      `{ matches: { leftId: string; rightId: string }[] }`
 *  - sequencing:    `{ order: string[] }`
 *  - label_picture: `{ assignments: Record<string, string> }` (targetId -> labelId)
 *
 * Graders are tolerant: malformed answers return a failed result and never throw.
 */

import { z } from "zod";

export const MINI_ACTIVITY_KINDS = ["matching", "sequencing", "label_picture"] as const;
export type MiniActivityKind = (typeof MINI_ACTIVITY_KINDS)[number];
export const miniActivityKindSchema = z.enum(MINI_ACTIVITY_KINDS);

export const MINI_ACTIVITY_LIMITS = {
  titleMax: 160,
  idMax: 40,
  imagePathMax: 200,
  matching: { minPairs: 3, maxPairs: 6, textMax: 120 },
  sequencing: { minSteps: 3, maxSteps: 8, textMax: 160 },
  labelPicture: { minLabels: 2, maxLabels: 8, labelTextMax: 80, minTargets: 2, maxTargets: 8 },
} as const;

export interface BilingualText {
  en: string;
  bn: string;
}

function requiredText(max: number) {
  return z
    .string()
    .trim()
    .min(1, { message: "required" })
    .max(max, { message: "tooLong" });
}

function bilingualTextSchema(max: number) {
  return z.object({
    en: requiredText(max),
    bn: requiredText(max),
  });
}

export const miniActivityItemIdSchema = z
  .string()
  .trim()
  .min(1, { message: "required" })
  .max(MINI_ACTIVITY_LIMITS.idMax, { message: "tooLong" })
  .regex(/^[A-Za-z0-9_-]+$/, { message: "invalidId" });

/* -------------------------------------------------------------------------- */
/* Label-the-picture image path (same-origin public path only, docs/11)        */
/* -------------------------------------------------------------------------- */

const PUBLIC_IMAGE_PATH_PATTERN = /^\/[A-Za-z0-9._~/-]+$/;

/**
 * Accepts only same-origin public paths such as `/mini-activities/robot-parts.png`.
 * Rejects protocols (`http:`, `https:`, `data:`), protocol-relative `//host`,
 * `..`/`.` segments, backslashes, query/hash, whitespace and non-ASCII chars.
 */
export function isValidMiniActivityImagePath(value: string): boolean {
  if (value.length < 2 || value.length > MINI_ACTIVITY_LIMITS.imagePathMax) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  if (value.includes("//") || value.includes("\\") || value.includes(":")) return false;
  if (!PUBLIC_IMAGE_PATH_PATTERN.test(value)) return false;
  if (value.endsWith("/")) return false;
  const segments = value.slice(1).split("/");
  return segments.every(
    (segment) => segment.length > 0 && segment !== "." && segment !== "..",
  );
}

export const publicImagePathSchema = z
  .string()
  .trim()
  .max(MINI_ACTIVITY_LIMITS.imagePathMax, { message: "invalidImagePath" })
  .refine(isValidMiniActivityImagePath, { message: "invalidImagePath" });

/* -------------------------------------------------------------------------- */
/* Payload schemas                                                            */
/* -------------------------------------------------------------------------- */

// Matching — 3..6 pairs. Pair `id` identifies both the left and right card;
// the correct match for left `id` is right `id`.
export const matchingPairSchema = z.object({
  id: miniActivityItemIdSchema,
  left: bilingualTextSchema(MINI_ACTIVITY_LIMITS.matching.textMax),
  right: bilingualTextSchema(MINI_ACTIVITY_LIMITS.matching.textMax),
});
export type MatchingPair = z.infer<typeof matchingPairSchema>;

export const matchingActivityPayloadSchema = z
  .object({
    pairs: z
      .array(matchingPairSchema)
      .min(MINI_ACTIVITY_LIMITS.matching.minPairs, { message: "tooFew" })
      .max(MINI_ACTIVITY_LIMITS.matching.maxPairs, { message: "tooMany" }),
  })
  .superRefine((data, ctx) => {
    const ids = new Set<string>();
    const leftEn = new Set<string>();
    const leftBn = new Set<string>();
    const rightEn = new Set<string>();
    const rightBn = new Set<string>();

    data.pairs.forEach((pair, index) => {
      if (ids.has(pair.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["pairs", index, "id"],
          message: "duplicateId",
        });
      }
      ids.add(pair.id);

      const checks: {
        seen: Set<string>;
        value: string;
        side: "left" | "right";
        lang: "en" | "bn";
      }[] = [
        { seen: leftEn, value: pair.left.en, side: "left", lang: "en" },
        { seen: leftBn, value: pair.left.bn, side: "left", lang: "bn" },
        { seen: rightEn, value: pair.right.en, side: "right", lang: "en" },
        { seen: rightBn, value: pair.right.bn, side: "right", lang: "bn" },
      ];
      for (const check of checks) {
        if (check.seen.has(check.value)) {
          ctx.addIssue({
            code: "custom",
            path: ["pairs", index, check.side, check.lang],
            message: "duplicateText",
          });
        }
        check.seen.add(check.value);
      }
    });
  });
export type MatchingActivityPayload = z.infer<typeof matchingActivityPayloadSchema>;

// Sequencing — 3..8 steps; the array order IS the canonical correct order.
export const sequencingStepSchema = z.object({
  id: miniActivityItemIdSchema,
  text: bilingualTextSchema(MINI_ACTIVITY_LIMITS.sequencing.textMax),
});
export type SequencingStep = z.infer<typeof sequencingStepSchema>;

export const sequencingActivityPayloadSchema = z
  .object({
    steps: z
      .array(sequencingStepSchema)
      .min(MINI_ACTIVITY_LIMITS.sequencing.minSteps, { message: "tooFew" })
      .max(MINI_ACTIVITY_LIMITS.sequencing.maxSteps, { message: "tooMany" }),
  })
  .superRefine((data, ctx) => {
    const ids = new Set<string>();
    const en = new Set<string>();
    const bn = new Set<string>();

    data.steps.forEach((step, index) => {
      if (ids.has(step.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", index, "id"],
          message: "duplicateId",
        });
      }
      ids.add(step.id);

      if (en.has(step.text.en)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", index, "text", "en"],
          message: "duplicateText",
        });
      }
      en.add(step.text.en);

      if (bn.has(step.text.bn)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", index, "text", "bn"],
          message: "duplicateText",
        });
      }
      bn.add(step.text.bn);
    });
  });
export type SequencingActivityPayload = z.infer<typeof sequencingActivityPayloadSchema>;

// Label-the-picture — 2..8 labels + 2..8 hotspots in one-to-one correspondence.
export const labelPictureLabelSchema = z.object({
  id: miniActivityItemIdSchema,
  text: bilingualTextSchema(MINI_ACTIVITY_LIMITS.labelPicture.labelTextMax),
});
export type LabelPictureLabel = z.infer<typeof labelPictureLabelSchema>;

export const labelPictureTargetSchema = z.object({
  id: miniActivityItemIdSchema,
  labelId: miniActivityItemIdSchema,
  xPercent: z
    .number()
    .min(0, { message: "coordinates" })
    .max(100, { message: "coordinates" }),
  yPercent: z
    .number()
    .min(0, { message: "coordinates" })
    .max(100, { message: "coordinates" }),
});
export type LabelPictureTarget = z.infer<typeof labelPictureTargetSchema>;

export const labelPictureActivityPayloadSchema = z
  .object({
    imagePath: publicImagePathSchema,
    labels: z
      .array(labelPictureLabelSchema)
      .min(MINI_ACTIVITY_LIMITS.labelPicture.minLabels, { message: "tooFew" })
      .max(MINI_ACTIVITY_LIMITS.labelPicture.maxLabels, { message: "tooMany" }),
    targets: z
      .array(labelPictureTargetSchema)
      .min(MINI_ACTIVITY_LIMITS.labelPicture.minTargets, { message: "tooFew" })
      .max(MINI_ACTIVITY_LIMITS.labelPicture.maxTargets, { message: "tooMany" }),
  })
  .superRefine((data, ctx) => {
    const labelIds = new Set<string>();
    const labelEn = new Set<string>();
    const labelBn = new Set<string>();

    data.labels.forEach((label, index) => {
      if (labelIds.has(label.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["labels", index, "id"],
          message: "duplicateId",
        });
      }
      labelIds.add(label.id);

      if (labelEn.has(label.text.en)) {
        ctx.addIssue({
          code: "custom",
          path: ["labels", index, "text", "en"],
          message: "duplicateText",
        });
      }
      labelEn.add(label.text.en);

      if (labelBn.has(label.text.bn)) {
        ctx.addIssue({
          code: "custom",
          path: ["labels", index, "text", "bn"],
          message: "duplicateText",
        });
      }
      labelBn.add(label.text.bn);
    });

    const targetIds = new Set<string>();
    const usedLabels = new Set<string>();

    data.targets.forEach((target, index) => {
      if (targetIds.has(target.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["targets", index, "id"],
          message: "duplicateId",
        });
      }
      targetIds.add(target.id);

      if (!labelIds.has(target.labelId)) {
        ctx.addIssue({
          code: "custom",
          path: ["targets", index, "labelId"],
          message: "unknownLabel",
        });
      } else if (usedLabels.has(target.labelId)) {
        ctx.addIssue({
          code: "custom",
          path: ["targets", index, "labelId"],
          message: "duplicateLabel",
        });
      } else {
        usedLabels.add(target.labelId);
      }
    });

    data.labels.forEach((label, index) => {
      if (!usedLabels.has(label.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["labels", index, "id"],
          message: "unusedLabel",
        });
      }
    });

    if (data.targets.length !== data.labels.length) {
      ctx.addIssue({
        code: "custom",
        path: ["targets"],
        message: "countMismatch",
      });
    }
  });
export type LabelPictureActivityPayload = z.infer<typeof labelPictureActivityPayloadSchema>;

export type MiniActivityPayload =
  | MatchingActivityPayload
  | SequencingActivityPayload
  | LabelPictureActivityPayload;

/** Returns the Zod schema for a payload of the given kind. */
export function miniActivityPayloadSchema(kind: "matching"): typeof matchingActivityPayloadSchema;
export function miniActivityPayloadSchema(
  kind: "sequencing",
): typeof sequencingActivityPayloadSchema;
export function miniActivityPayloadSchema(
  kind: "label_picture",
): typeof labelPictureActivityPayloadSchema;
export function miniActivityPayloadSchema(
  kind: MiniActivityKind,
):
  | typeof matchingActivityPayloadSchema
  | typeof sequencingActivityPayloadSchema
  | typeof labelPictureActivityPayloadSchema;
export function miniActivityPayloadSchema(kind: MiniActivityKind) {
  switch (kind) {
    case "matching":
      return matchingActivityPayloadSchema;
    case "sequencing":
      return sequencingActivityPayloadSchema;
    case "label_picture":
      return labelPictureActivityPayloadSchema;
  }
}

export type MiniActivityPayloadParseResult =
  | { success: true; kind: "matching"; data: MatchingActivityPayload }
  | { success: true; kind: "sequencing"; data: SequencingActivityPayload }
  | { success: true; kind: "label_picture"; data: LabelPictureActivityPayload }
  | { success: false; error: z.ZodError };

/** Parses an untrusted payload for a known kind, preserving the kind/data pairing. */
export function parseMiniActivityPayload(
  kind: MiniActivityKind,
  payload: unknown,
): MiniActivityPayloadParseResult {
  switch (kind) {
    case "matching": {
      const parsed = matchingActivityPayloadSchema.safeParse(payload);
      return parsed.success
        ? { success: true, kind: "matching", data: parsed.data }
        : { success: false, error: parsed.error };
    }
    case "sequencing": {
      const parsed = sequencingActivityPayloadSchema.safeParse(payload);
      return parsed.success
        ? { success: true, kind: "sequencing", data: parsed.data }
        : { success: false, error: parsed.error };
    }
    case "label_picture": {
      const parsed = labelPictureActivityPayloadSchema.safeParse(payload);
      return parsed.success
        ? { success: true, kind: "label_picture", data: parsed.data }
        : { success: false, error: parsed.error };
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Answer schemas (canonical shapes submitted by the player)                   */
/* -------------------------------------------------------------------------- */

const answerIdSchema = z.string().min(1).max(64);

export const matchingAnswerSchema = z.object({
  matches: z
    .array(
      z.object({
        leftId: answerIdSchema,
        rightId: answerIdSchema,
      }),
    )
    .max(12, { message: "tooMany" }),
});
export type MatchingAnswer = z.infer<typeof matchingAnswerSchema>;

export const sequencingAnswerSchema = z.object({
  order: z.array(answerIdSchema).max(16, { message: "tooMany" }),
});
export type SequencingAnswer = z.infer<typeof sequencingAnswerSchema>;

export const labelPictureAnswerSchema = z.object({
  assignments: z
    .record(answerIdSchema, answerIdSchema)
    .refine((value) => Object.keys(value).length <= 16, { message: "tooMany" }),
});
export type LabelPictureAnswer = z.infer<typeof labelPictureAnswerSchema>;

/* -------------------------------------------------------------------------- */
/* Pure server-side graders                                                   */
/* -------------------------------------------------------------------------- */

export interface MiniActivityGradeResult {
  passed: boolean;
  correctCount: number;
  total: number;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function failedGrade(total: number): MiniActivityGradeResult {
  return { passed: false, correctCount: 0, total };
}

function normalizeMatchingAnswer(
  answer: unknown,
): { leftId: string; rightId: string }[] | null {
  let source: unknown;
  if (Array.isArray(answer)) {
    source = answer;
  } else if (isPlainRecord(answer)) {
    if ("matches" in answer) {
      source = answer.matches;
    } else {
      // Also accept a plain `{ [leftId]: rightId }` mapping.
      const entries: { leftId: string; rightId: string }[] = [];
      for (const [leftId, rightId] of Object.entries(answer)) {
        if (typeof rightId !== "string") return null;
        entries.push({ leftId, rightId });
      }
      return entries;
    }
  } else {
    return null;
  }

  if (!Array.isArray(source)) return null;
  const entries: { leftId: string; rightId: string }[] = [];
  for (const item of source) {
    if (
      !isPlainRecord(item) ||
      typeof item.leftId !== "string" ||
      typeof item.rightId !== "string"
    ) {
      return null;
    }
    entries.push({ leftId: item.leftId, rightId: item.rightId });
  }
  return entries;
}

/**
 * Passing requires every pair to be matched to its own right card. The answer
 * may be `{ matches: [{ leftId, rightId }] }`, the bare array, or a
 * `{ [leftId]: rightId }` mapping. Duplicate `leftId` entries keep the first.
 */
export function gradeMatching(
  payload: MatchingActivityPayload,
  answer: unknown,
): MiniActivityGradeResult {
  const total = payload.pairs.length;
  const entries = normalizeMatchingAnswer(answer);
  if (!entries) return failedGrade(total);

  const chosen = new Map<string, string>();
  for (const entry of entries) {
    if (!chosen.has(entry.leftId)) chosen.set(entry.leftId, entry.rightId);
  }

  let correctCount = 0;
  for (const pair of payload.pairs) {
    if (chosen.get(pair.id) === pair.id) correctCount += 1;
  }

  return { passed: total > 0 && correctCount === total, correctCount, total };
}

function normalizeSequencingOrder(answer: unknown): unknown[] | null {
  if (Array.isArray(answer)) return answer;
  if (isPlainRecord(answer) && Array.isArray(answer.order)) return answer.order;
  return null;
}

/**
 * Passing requires the exact canonical step order (same length, every index
 * matching). The answer may be `{ order: string[] }` or the bare array.
 */
export function gradeSequencing(
  payload: SequencingActivityPayload,
  answer: unknown,
): MiniActivityGradeResult {
  const total = payload.steps.length;
  const order = normalizeSequencingOrder(answer);
  if (!order) return failedGrade(total);

  let correctCount = 0;
  for (let index = 0; index < total; index += 1) {
    if (order[index] === payload.steps[index].id) correctCount += 1;
  }

  const passed = total > 0 && order.length === total && correctCount === total;
  return { passed, correctCount, total };
}

function toAssignmentMap(value: unknown): Map<string, string> | null {
  if (!isPlainRecord(value)) return null;
  const map = new Map<string, string>();
  for (const [key, val] of Object.entries(value)) {
    if (typeof val !== "string") return null;
    map.set(key, val);
  }
  return map;
}

function normalizeLabelAssignments(answer: unknown): Map<string, string> | null {
  if (!isPlainRecord(answer)) return null;
  if ("assignments" in answer) return toAssignmentMap(answer.assignments);
  // Also accept a plain `{ [targetId]: labelId }` mapping.
  return toAssignmentMap(answer);
}

/**
 * Passing requires every hotspot to carry its own label. The answer may be
 * `{ assignments: { [targetId]: labelId } }` or the bare mapping.
 */
export function gradeLabelPicture(
  payload: LabelPictureActivityPayload,
  answer: unknown,
): MiniActivityGradeResult {
  const total = payload.targets.length;
  const assignments = normalizeLabelAssignments(answer);
  if (!assignments) return failedGrade(total);

  let correctCount = 0;
  for (const target of payload.targets) {
    if (assignments.get(target.id) === target.labelId) correctCount += 1;
  }

  return { passed: total > 0 && correctCount === total, correctCount, total };
}

/* -------------------------------------------------------------------------- */
/* Client-safe play view                                                       */
/* -------------------------------------------------------------------------- */

export interface PlayTextItem {
  id: string;
  text: BilingualText;
}

export interface PlayTarget {
  id: string;
  xPercent: number;
  yPercent: number;
}

/**
 * Shuffled, client-safe view passed to `MiniActivityPlayer`. Contains NO
 * `labelId` on targets and NO `passed`/correct flags or answer key.
 */
export type MiniActivityPlayView =
  | { kind: "matching"; lefts: PlayTextItem[]; rights: PlayTextItem[] }
  | { kind: "sequencing"; steps: PlayTextItem[] }
  | {
      kind: "label_picture";
      imagePath: string;
      labels: PlayTextItem[];
      targets: PlayTarget[];
    };

export interface MiniActivitySource {
  id?: string;
  kind: MiniActivityKind;
  titleEn?: string | null;
  titleBn?: string | null;
  payload: unknown;
}

function fisherYates<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const bounded = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
    const j = Math.floor(bounded * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Fisher-Yates shuffle that never returns the original order for length > 1. */
function shuffleNonIdentity<T>(items: readonly T[], rng: () => number): T[] {
  if (items.length <= 1) return [...items];
  const shuffled = fisherYates(items, rng);
  const unchanged = shuffled.every((item, index) => item === items[index]);
  if (!unchanged) return shuffled;
  return [...items.slice(1), items[0]];
}

/**
 * Builds a shuffled play view (matching rights shuffled; sequencing steps
 * shuffled; label-picture labels shuffled and target `labelId` stripped).
 * Locale-agnostic: text stays as bilingual `{ en, bn }` objects.
 *
 * @param rng Optional RNG in [0, 1) for deterministic tests (defaults to Math.random).
 * @returns The play view, or `null` when the stored payload is invalid for `kind`.
 */
export function toMiniActivityPlayView(
  activity: MiniActivitySource,
  rng: () => number = Math.random,
): MiniActivityPlayView | null {
  switch (activity.kind) {
    case "matching": {
      const parsed = matchingActivityPayloadSchema.safeParse(activity.payload);
      if (!parsed.success) return null;
      const lefts: PlayTextItem[] = parsed.data.pairs.map((pair) => ({
        id: pair.id,
        text: { en: pair.left.en, bn: pair.left.bn },
      }));
      const rights = shuffleNonIdentity(
        parsed.data.pairs.map((pair) => ({
          id: pair.id,
          text: { en: pair.right.en, bn: pair.right.bn },
        })),
        rng,
      );
      return { kind: "matching", lefts, rights };
    }
    case "sequencing": {
      const parsed = sequencingActivityPayloadSchema.safeParse(activity.payload);
      if (!parsed.success) return null;
      const steps = shuffleNonIdentity(
        parsed.data.steps.map((step) => ({
          id: step.id,
          text: { en: step.text.en, bn: step.text.bn },
        })),
        rng,
      );
      return { kind: "sequencing", steps };
    }
    case "label_picture": {
      const parsed = labelPictureActivityPayloadSchema.safeParse(activity.payload);
      if (!parsed.success) return null;
      const labels = shuffleNonIdentity(
        parsed.data.labels.map((label) => ({
          id: label.id,
          text: { en: label.text.en, bn: label.text.bn },
        })),
        rng,
      );
      // Strip `labelId` — the player must never receive the answer key.
      const targets: PlayTarget[] = parsed.data.targets.map((target) => ({
        id: target.id,
        xPercent: target.xPercent,
        yPercent: target.yPercent,
      }));
      return { kind: "label_picture", imagePath: parsed.data.imagePath, labels, targets };
    }
    default:
      return null;
  }
}

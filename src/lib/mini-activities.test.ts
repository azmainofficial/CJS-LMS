import { describe, expect, it } from "vitest";
import {
  gradeLabelPicture,
  gradeMatching,
  gradeSequencing,
  isValidMiniActivityImagePath,
  labelPictureActivityPayloadSchema,
  labelPictureAnswerSchema,
  matchingActivityPayloadSchema,
  matchingAnswerSchema,
  miniActivityPayloadSchema,
  parseMiniActivityPayload,
  sequencingActivityPayloadSchema,
  sequencingAnswerSchema,
  toMiniActivityPlayView,
  type LabelPictureActivityPayload,
  type MatchingActivityPayload,
  type SequencingActivityPayload,
} from "./mini-activities";

const MATCHING_PAYLOAD: MatchingActivityPayload = {
  pairs: [
    {
      id: "p1",
      left: { en: "Battery", bn: "ব্যাটারি" },
      right: { en: "Stores power", bn: "শক্তি জমা রাখে" },
    },
    {
      id: "p2",
      left: { en: "Switch", bn: "সুইচ" },
      right: { en: "Opens the circuit", bn: "সার্কিট চালু-বন্ধ করে" },
    },
    {
      id: "p3",
      left: { en: "LED", bn: "এলইডি" },
      right: { en: "Lights up", bn: "আলো দেয়" },
    },
  ],
};

const SEQUENCING_PAYLOAD: SequencingActivityPayload = {
  steps: [
    { id: "s1", text: { en: "Connect the battery", bn: "ব্যাটারি যুক্ত করো" } },
    { id: "s2", text: { en: "Close the switch", bn: "সুইচ বন্ধ করো" } },
    { id: "s3", text: { en: "Watch the LED glow", bn: "এলইডি জ্বলতে দেখো" } },
  ],
};

const LABEL_PICTURE_PAYLOAD: LabelPictureActivityPayload = {
  imagePath: "/mini-activities/robot-parts.png",
  labels: [
    { id: "l1", text: { en: "Antenna", bn: "অ্যান্টেনা" } },
    { id: "l2", text: { en: "Wheel", bn: "চাকা" } },
  ],
  targets: [
    { id: "t1", labelId: "l1", xPercent: 50, yPercent: 10 },
    { id: "t2", labelId: "l2", xPercent: 30, yPercent: 85 },
  ],
};

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("mini-activity payload schemas", () => {
  it("accepts valid payloads for all three kinds and trims text", () => {
    const matching = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 0
          ? {
              ...pair,
              left: { en: "  Battery  ", bn: " ব্যাটারি " },
            }
          : pair,
      ),
    });
    expect(matching.success).toBe(true);
    if (matching.success) {
      expect(matching.data.pairs[0].left).toEqual({ en: "Battery", bn: "ব্যাটারি" });
    }

    expect(sequencingActivityPayloadSchema.safeParse(SEQUENCING_PAYLOAD).success).toBe(true);
    expect(labelPictureActivityPayloadSchema.safeParse(LABEL_PICTURE_PAYLOAD).success).toBe(true);
  });

  it("enforces matching pair count, text requirements, uniqueness and limits", () => {
    const twoPairs = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.slice(0, 2),
    });
    expect(twoPairs.success).toBe(false);

    const sevenPairs = {
      pairs: Array.from({ length: 7 }, (_, i) => ({
        id: `p${i + 1}`,
        left: { en: `Left ${i + 1}`, bn: `বাম ${i + 1}` },
        right: { en: `Right ${i + 1}`, bn: `ডান ${i + 1}` },
      })),
    };
    expect(matchingActivityPayloadSchema.safeParse(sevenPairs).success).toBe(false);

    const sixPairs = { pairs: sevenPairs.pairs.slice(0, 6) };
    expect(matchingActivityPayloadSchema.safeParse(sixPairs).success).toBe(true);

    const emptyText = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 1 ? { ...pair, left: { en: "   ", bn: "সুইচ" } } : pair,
      ),
    });
    expect(emptyText.success).toBe(false);

    const tooLong = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 0 ? { ...pair, right: { en: "x".repeat(121), bn: pair.right.bn } } : pair,
      ),
    });
    expect(tooLong.success).toBe(false);

    const duplicateIds = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 2 ? { ...pair, id: "p1" } : pair,
      ),
    });
    expect(duplicateIds.success).toBe(false);
    if (!duplicateIds.success) {
      expect(duplicateIds.error.issues.some((issue) => issue.message === "duplicateId")).toBe(true);
    }

    const duplicateLeft = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 1 ? { ...pair, left: { ...pair.left, en: "Battery" } } : pair,
      ),
    });
    expect(duplicateLeft.success).toBe(false);

    const duplicateRightBn = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 2
          ? { ...pair, right: { ...pair.right, bn: "শক্তি জমা রাখে" } }
          : pair,
      ),
    });
    expect(duplicateRightBn.success).toBe(false);

    const badId = matchingActivityPayloadSchema.safeParse({
      pairs: MATCHING_PAYLOAD.pairs.map((pair, index) =>
        index === 0 ? { ...pair, id: "bad id!" } : pair,
      ),
    });
    expect(badId.success).toBe(false);
  });

  it("enforces sequencing step count, uniqueness and text requirements", () => {
    expect(
      sequencingActivityPayloadSchema.safeParse({ steps: SEQUENCING_PAYLOAD.steps.slice(0, 2) })
        .success,
    ).toBe(false);

    const nineSteps = {
      steps: Array.from({ length: 9 }, (_, i) => ({
        id: `s${i + 1}`,
        text: { en: `Step ${i + 1}`, bn: `ধাপ ${i + 1}` },
      })),
    };
    expect(sequencingActivityPayloadSchema.safeParse(nineSteps).success).toBe(false);
    expect(
      sequencingActivityPayloadSchema.safeParse({ steps: nineSteps.steps.slice(0, 8) }).success,
    ).toBe(true);

    const duplicateId = sequencingActivityPayloadSchema.safeParse({
      steps: SEQUENCING_PAYLOAD.steps.map((step, index) =>
        index === 2 ? { ...step, id: "s1" } : step,
      ),
    });
    expect(duplicateId.success).toBe(false);

    const duplicateText = sequencingActivityPayloadSchema.safeParse({
      steps: SEQUENCING_PAYLOAD.steps.map((step, index) =>
        index === 1 ? { ...step, text: { ...step.text, en: "Connect the battery" } } : step,
      ),
    });
    expect(duplicateText.success).toBe(false);

    const emptyBn = sequencingActivityPayloadSchema.safeParse({
      steps: SEQUENCING_PAYLOAD.steps.map((step, index) =>
        index === 0 ? { ...step, text: { ...step.text, bn: " " } } : step,
      ),
    });
    expect(emptyBn.success).toBe(false);
  });

  it("rejects unsafe label-picture image paths and accepts same-origin public paths", () => {
    const badPaths = [
      "http://evil.example/x.png",
      "https://evil.example/x.png",
      "//evil.example/x.png",
      "/../x.png",
      "/a/../b.png",
      "/a/./b.png",
      "data:image/png;base64,iVBORw0KGgo=",
      "javascript:alert(1)",
      "logo.png",
      "/a\\b.png",
      "/a//b.png",
      "/",
      "/a/",
      "/a b.png",
      "/a?x=1",
      "/a#frag",
      `/${"a".repeat(200)}.png`,
      "",
    ];
    for (const imagePath of badPaths) {
      expect(isValidMiniActivityImagePath(imagePath), imagePath).toBe(false);
      const parsed = labelPictureActivityPayloadSchema.safeParse({
        ...LABEL_PICTURE_PAYLOAD,
        imagePath,
      });
      expect(parsed.success, imagePath).toBe(false);
    }

    for (const imagePath of [
      "/logo.png",
      "/mini-activities/robot-parts.svg",
      "/mini-activities/robot_parts-1.webp",
      "/a/b/c~d.png",
    ]) {
      expect(isValidMiniActivityImagePath(imagePath), imagePath).toBe(true);
      const parsed = labelPictureActivityPayloadSchema.safeParse({
        ...LABEL_PICTURE_PAYLOAD,
        imagePath,
      });
      expect(parsed.success, imagePath).toBe(true);
    }
  });

  it("enforces label-picture counts, one-to-one labels, uniqueness and coordinates", () => {
    const singleLabel = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      labels: [LABEL_PICTURE_PAYLOAD.labels[0]],
      targets: [{ id: "t1", labelId: "l1", xPercent: 10, yPercent: 10 }],
    });
    expect(singleLabel.success).toBe(false);

    const unknownLabel = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "missing", xPercent: 50, yPercent: 10 },
        { id: "t2", labelId: "l2", xPercent: 30, yPercent: 85 },
      ],
    });
    expect(unknownLabel.success).toBe(false);
    if (!unknownLabel.success) {
      expect(unknownLabel.error.issues.some((issue) => issue.message === "unknownLabel")).toBe(true);
    }

    const duplicateLabel = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 50, yPercent: 10 },
        { id: "t2", labelId: "l1", xPercent: 30, yPercent: 85 },
      ],
    });
    expect(duplicateLabel.success).toBe(false);

    const unusedLabel = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 50, yPercent: 10 },
        { id: "t2", labelId: "l1", xPercent: 30, yPercent: 85 },
        { id: "t3", labelId: "l1", xPercent: 10, yPercent: 10 },
      ],
    });
    expect(unusedLabel.success).toBe(false);

    const countMismatch = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      labels: [
        ...LABEL_PICTURE_PAYLOAD.labels,
        { id: "l3", text: { en: "Head", bn: "মাথা" } },
      ],
      targets: [
        { id: "t1", labelId: "l1", xPercent: 50, yPercent: 10 },
        { id: "t2", labelId: "l2", xPercent: 30, yPercent: 85 },
        { id: "t3", labelId: "l3", xPercent: 50, yPercent: 40 },
      ],
    });
    // 3 labels + 3 targets is valid on its own; mismatched counts fail below.
    expect(countMismatch.success).toBe(true);

    const mismatched = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      labels: [...LABEL_PICTURE_PAYLOAD.labels, { id: "l3", text: { en: "Head", bn: "মাথা" } }],
    });
    expect(mismatched.success).toBe(false);

    const outOfRange = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 50, yPercent: -0.1 },
        { id: "t2", labelId: "l2", xPercent: 30, yPercent: 85 },
      ],
    });
    expect(outOfRange.success).toBe(false);

    const overHundred = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 100.1, yPercent: 10 },
        { id: "t2", labelId: "l2", xPercent: 30, yPercent: 85 },
      ],
    });
    expect(overHundred.success).toBe(false);

    const boundary = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 0, yPercent: 100 },
        { id: "t2", labelId: "l2", xPercent: 100, yPercent: 0 },
      ],
    });
    expect(boundary.success).toBe(true);

    const emptyLabelText = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      labels: LABEL_PICTURE_PAYLOAD.labels.map((label, index) =>
        index === 0 ? { ...label, text: { en: "", bn: label.text.bn } } : label,
      ),
    });
    expect(emptyLabelText.success).toBe(false);

    const duplicateIds = labelPictureActivityPayloadSchema.safeParse({
      ...LABEL_PICTURE_PAYLOAD,
      targets: [
        { id: "t1", labelId: "l1", xPercent: 50, yPercent: 10 },
        { id: "t1", labelId: "l2", xPercent: 30, yPercent: 85 },
      ],
    });
    expect(duplicateIds.success).toBe(false);
  });

  it("routes payloads by kind through miniActivityPayloadSchema and parseMiniActivityPayload", () => {
    expect(
      miniActivityPayloadSchema("matching").safeParse(MATCHING_PAYLOAD).success,
    ).toBe(true);
    expect(
      miniActivityPayloadSchema("matching").safeParse(SEQUENCING_PAYLOAD).success,
    ).toBe(false);
    expect(
      miniActivityPayloadSchema("sequencing").safeParse(SEQUENCING_PAYLOAD).success,
    ).toBe(true);
    expect(
      miniActivityPayloadSchema("label_picture").safeParse(LABEL_PICTURE_PAYLOAD).success,
    ).toBe(true);

    const parsed = parseMiniActivityPayload("sequencing", SEQUENCING_PAYLOAD);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.kind).toBe("sequencing");
      if (parsed.kind === "sequencing") {
        expect(parsed.data.steps).toHaveLength(3);
      }
    }

    const invalid = parseMiniActivityPayload("label_picture", { imagePath: "http://evil" });
    expect(invalid.success).toBe(false);
  });
});

describe("answer schemas", () => {
  it("validates canonical answer envelopes", () => {
    expect(
      matchingAnswerSchema.safeParse({
        matches: [{ leftId: "p1", rightId: "p1" }],
      }).success,
    ).toBe(true);
    expect(matchingAnswerSchema.safeParse({ matches: [{ leftId: "p1" }] }).success).toBe(false);

    expect(sequencingAnswerSchema.safeParse({ order: ["s1", "s2", "s3"] }).success).toBe(true);
    expect(sequencingAnswerSchema.safeParse({ order: "nope" }).success).toBe(false);

    expect(
      labelPictureAnswerSchema.safeParse({ assignments: { t1: "l1", t2: "l2" } }).success,
    ).toBe(true);
    expect(labelPictureAnswerSchema.safeParse({ assignments: { t1: 5 } }).success).toBe(false);
  });
});

describe("gradeMatching", () => {
  it("passes only when every pair is matched correctly", () => {
    const perfect = gradeMatching(MATCHING_PAYLOAD, {
      matches: [
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p2" },
        { leftId: "p3", rightId: "p3" },
      ],
    });
    expect(perfect).toEqual({ passed: true, correctCount: 3, total: 3 });

    const partial = gradeMatching(MATCHING_PAYLOAD, {
      matches: [
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p3" },
        { leftId: "p3", rightId: "p2" },
      ],
    });
    expect(partial).toEqual({ passed: false, correctCount: 1, total: 3 });

    const missing = gradeMatching(MATCHING_PAYLOAD, {
      matches: [{ leftId: "p1", rightId: "p1" }],
    });
    expect(missing).toEqual({ passed: false, correctCount: 1, total: 3 });
  });

  it("tolerates malformed answers and accepts list or mapping forms", () => {
    const badAnswers: unknown[] = [
      null,
      undefined,
      "p1",
      42,
      {},
      { matches: null },
      { matches: [{ leftId: "p1", rightId: 3 }] },
      [{ leftId: "p1" }],
    ];
    for (const answer of badAnswers) {
      expect(() => gradeMatching(MATCHING_PAYLOAD, answer)).not.toThrow();
      expect(gradeMatching(MATCHING_PAYLOAD, answer)).toEqual({
        passed: false,
        correctCount: 0,
        total: 3,
      });
    }

    // Bare array form
    expect(
      gradeMatching(MATCHING_PAYLOAD, [
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p2" },
        { leftId: "p3", rightId: "p3" },
        { leftId: "unknown", rightId: "unknown" },
      ]).passed,
    ).toBe(true);

    // Plain mapping form `{ [leftId]: rightId }`
    expect(gradeMatching(MATCHING_PAYLOAD, { p1: "p1", p2: "p2", p3: "p3" }).passed).toBe(true);
  });

  it("keeps the first duplicate leftId entry and ignores unknown pairs", () => {
    const duplicateFirstWrong = gradeMatching(MATCHING_PAYLOAD, {
      matches: [
        { leftId: "p1", rightId: "p2" },
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p2" },
        { leftId: "p3", rightId: "p3" },
        { leftId: "p999", rightId: "p999" },
      ],
    });
    expect(duplicateFirstWrong).toEqual({ passed: false, correctCount: 2, total: 3 });
  });
});

describe("gradeSequencing", () => {
  it("passes only on the exact canonical order", () => {
    expect(
      gradeSequencing(SEQUENCING_PAYLOAD, { order: ["s1", "s2", "s3"] }),
    ).toEqual({ passed: true, correctCount: 3, total: 3 });

    // Swapped first two steps: only position 3 is right.
    expect(
      gradeSequencing(SEQUENCING_PAYLOAD, { order: ["s2", "s1", "s3"] }),
    ).toEqual({ passed: false, correctCount: 1, total: 3 });

    // Short, long and duplicated orders never pass.
    expect(gradeSequencing(SEQUENCING_PAYLOAD, { order: ["s1", "s2"] })).toEqual({
      passed: false,
      correctCount: 2,
      total: 3,
    });
    expect(gradeSequencing(SEQUENCING_PAYLOAD, { order: ["s1", "s2", "s3", "s3"] })).toEqual({
      passed: false,
      correctCount: 3,
      total: 3,
    });
    expect(gradeSequencing(SEQUENCING_PAYLOAD, { order: ["s1", "s1", "s3"] })).toEqual({
      passed: false,
      correctCount: 2,
      total: 3,
    });
  });

  it("tolerates malformed answers and accepts a bare array", () => {
    for (const answer of [null, undefined, "s1,s2,s3", 7, [], { order: "s1" }, [1, 2, 3]]) {
      expect(() => gradeSequencing(SEQUENCING_PAYLOAD, answer)).not.toThrow();
      const result = gradeSequencing(SEQUENCING_PAYLOAD, answer);
      expect(result.passed).toBe(false);
      expect(result.total).toBe(3);
    }

    expect(gradeSequencing(SEQUENCING_PAYLOAD, ["s1", "s2", "s3"]).passed).toBe(true);
    expect(gradeSequencing(SEQUENCING_PAYLOAD, ["s1", 42, "s3"])).toEqual({
      passed: false,
      correctCount: 2,
      total: 3,
    });
  });
});

describe("gradeLabelPicture", () => {
  it("passes only when every hotspot has its own label", () => {
    expect(
      gradeLabelPicture(LABEL_PICTURE_PAYLOAD, {
        assignments: { t1: "l1", t2: "l2" },
      }),
    ).toEqual({ passed: true, correctCount: 2, total: 2 });

    expect(
      gradeLabelPicture(LABEL_PICTURE_PAYLOAD, {
        assignments: { t1: "l1", t2: "l1" },
      }),
    ).toEqual({ passed: false, correctCount: 1, total: 2 });

    expect(gradeLabelPicture(LABEL_PICTURE_PAYLOAD, { assignments: { t1: "l1" } })).toEqual({
      passed: false,
      correctCount: 1,
      total: 2,
    });
  });

  it("tolerates malformed answers and accepts a direct mapping", () => {
    const badAnswers: unknown[] = [
      null,
      undefined,
      "t1",
      7,
      [],
      {},
      { assignments: null },
      { assignments: ["t1", "l1"] },
      { assignments: { t1: 1 } },
    ];
    for (const answer of badAnswers) {
      expect(() => gradeLabelPicture(LABEL_PICTURE_PAYLOAD, answer)).not.toThrow();
      expect(gradeLabelPicture(LABEL_PICTURE_PAYLOAD, answer)).toEqual({
        passed: false,
        correctCount: 0,
        total: 2,
      });
    }

    expect(gradeLabelPicture(LABEL_PICTURE_PAYLOAD, { t1: "l1", t2: "l2" }).passed).toBe(true);
    expect(
      gradeLabelPicture(LABEL_PICTURE_PAYLOAD, {
        assignments: { t1: "l2", t2: "l2", t3: "l1" },
      }),
    ).toEqual({ passed: false, correctCount: 1, total: 2 });
  });
});

describe("toMiniActivityPlayView", () => {
  it("builds a shuffled, answer-free matching view with a seeded rng", () => {
    const viewA = toMiniActivityPlayView(
      { id: "act-1", kind: "matching", titleEn: "Match", titleBn: "মিলাও", payload: MATCHING_PAYLOAD },
      seededRng(42),
    );
    const viewB = toMiniActivityPlayView(
      { id: "act-1", kind: "matching", payload: MATCHING_PAYLOAD },
      seededRng(42),
    );
    expect(viewA).not.toBeNull();
    expect(viewA).toEqual(viewB);
    if (!viewA || viewA.kind !== "matching") throw new Error("expected matching view");

    // Lefts keep authored order and text (bilingual).
    expect(viewA.lefts).toEqual(
      MATCHING_PAYLOAD.pairs.map((pair) => ({ id: pair.id, text: pair.left })),
    );

    // Rights are a permutation with the same ids and bilingual right text.
    expect(viewA.rights.map((item) => item.id).sort()).toEqual(["p1", "p2", "p3"]);
    for (const right of viewA.rights) {
      const pair = MATCHING_PAYLOAD.pairs.find((candidate) => candidate.id === right.id);
      expect(right.text).toEqual(pair?.right);
      expect(Object.keys(right).sort()).toEqual(["id", "text"]);
      expect(Object.keys(right.text).sort()).toEqual(["bn", "en"]);
    }
    for (const left of viewA.lefts) {
      expect(Object.keys(left).sort()).toEqual(["id", "text"]);
    }

    const serialized = JSON.stringify(viewA);
    expect(serialized).not.toContain("correct");
    expect(serialized).not.toContain("passed");
    expect(serialized).not.toContain("answer");

    // Identity RNG must still produce a non-identity shuffle.
    const identityRngView = toMiniActivityPlayView(
      { id: "act-1", kind: "matching", payload: MATCHING_PAYLOAD },
      () => 0.999999,
    );
    if (!identityRngView || identityRngView.kind !== "matching") {
      throw new Error("expected matching view");
    }
    expect(identityRngView.rights.map((item) => item.id)).toEqual(["p2", "p3", "p1"]);
  });

  it("builds a shuffled sequencing view preserving ids and text", () => {
    const view = toMiniActivityPlayView(
      { kind: "sequencing", payload: SEQUENCING_PAYLOAD },
      seededRng(7),
    );
    expect(view).not.toBeNull();
    if (!view || view.kind !== "sequencing") throw new Error("expected sequencing view");

    const again = toMiniActivityPlayView(
      { kind: "sequencing", payload: SEQUENCING_PAYLOAD },
      seededRng(7),
    );
    expect(view).toEqual(again);

    expect(view.steps.map((step) => step.id).sort()).toEqual(["s1", "s2", "s3"]);
    for (const step of view.steps) {
      const source = SEQUENCING_PAYLOAD.steps.find((candidate) => candidate.id === step.id);
      expect(step.text).toEqual(source?.text);
      expect(Object.keys(step).sort()).toEqual(["id", "text"]);
    }

    const identityRngView = toMiniActivityPlayView(
      { kind: "sequencing", payload: SEQUENCING_PAYLOAD },
      () => 0.999999,
    );
    if (!identityRngView || identityRngView.kind !== "sequencing") {
      throw new Error("expected sequencing view");
    }
    expect(identityRngView.steps.map((step) => step.id)).toEqual(["s2", "s3", "s1"]);

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("correct");
    expect(serialized).not.toContain("passed");
  });

  it("builds a label-picture view with shuffled labels and labelId stripped from targets", () => {
    const view = toMiniActivityPlayView(
      { kind: "label_picture", payload: LABEL_PICTURE_PAYLOAD },
      seededRng(99),
    );
    expect(view).not.toBeNull();
    if (!view || view.kind !== "label_picture") throw new Error("expected label_picture view");

    expect(view.imagePath).toBe("/mini-activities/robot-parts.png");
    expect(view.labels.map((label) => label.id).sort()).toEqual(["l1", "l2"]);
    for (const label of view.labels) {
      const source = LABEL_PICTURE_PAYLOAD.labels.find((candidate) => candidate.id === label.id);
      expect(label.text).toEqual(source?.text);
      expect(Object.keys(label).sort()).toEqual(["id", "text"]);
    }

    expect(view.targets).toEqual([
      { id: "t1", xPercent: 50, yPercent: 10 },
      { id: "t2", xPercent: 30, yPercent: 85 },
    ]);
    for (const target of view.targets) {
      expect(Object.keys(target).sort()).toEqual(["id", "xPercent", "yPercent"]);
    }

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("labelId");
    expect(serialized).not.toContain("correct");
    expect(serialized).not.toContain("passed");

    const again = toMiniActivityPlayView(
      { kind: "label_picture", payload: LABEL_PICTURE_PAYLOAD },
      seededRng(99),
    );
    expect(view).toEqual(again);
  });

  it("returns null for invalid payloads or mismatched kinds", () => {
    expect(
      toMiniActivityPlayView({ kind: "matching", payload: SEQUENCING_PAYLOAD }),
    ).toBeNull();
    expect(
      toMiniActivityPlayView({ kind: "sequencing", payload: { steps: [] } }),
    ).toBeNull();
    expect(
      toMiniActivityPlayView({
        kind: "label_picture",
        payload: { ...LABEL_PICTURE_PAYLOAD, imagePath: "https://evil.example/x.png" },
      }),
    ).toBeNull();
  });
});

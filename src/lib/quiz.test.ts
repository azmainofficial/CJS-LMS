import { describe, expect, it } from "vitest";
import { buildQuizAttemptPayload, gradeQuizAttempt, type RawQuizQuestion } from "./quiz";

const SAMPLE: RawQuizQuestion[] = [
  {
    id: "q1",
    promptEn: "What powers the LED?",
    promptBn: "LED-তে শক্তি দেয় কে?",
    options: [
      { en: "Battery", bn: "ব্যাটারি" },
      { en: "Paper", bn: "কাগজ" },
      { en: "Wood", bn: "কাঠ" },
    ],
    correctIndex: 0,
    hintEn: "Think about electricity",
    hintBn: "বিদ্যুতের কথা ভাবো",
  },
  {
    id: "q2",
    promptEn: "Which leg of an LED is longer?",
    promptBn: "LED-এর কোন পা লম্বা?",
    options: [
      { en: "Negative", bn: "ঋণাত্মক" },
      { en: "Positive", bn: "ধনাত্মক" },
    ],
    correctIndex: 1,
    hintEn: "Plus is longer",
    hintBn: "প্লাসটি লম্বা",
  },
];

describe("buildQuizAttemptPayload & gradeQuizAttempt", () => {
  it("never leaks correctIndex in the sanitized payload", () => {
    const { sanitized } = buildQuizAttemptPayload(SAMPLE, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng: () => 0.25,
    });
    expect(sanitized).toHaveLength(2);
    for (const q of sanitized) {
      expect("correctIndex" in q).toBe(false);
    }
  });

  it("grades shuffled options accurately by mapping through optionOrder", () => {
    const presented = [
      { questionId: "q1", optionOrder: [2, 0, 1] }, // original 0 ("Battery") is now displayed at index 1
      { questionId: "q2", optionOrder: [1, 0] }, // original 1 ("Positive") is now displayed at index 0
    ];
    const questionsById = new Map([
      ["q1", { correctIndex: 0 }],
      ["q2", { correctIndex: 1 }],
    ]);

    const perfect = gradeQuizAttempt({
      presented,
      answers: [
        { questionId: "q1", selectedIndex: 1 },
        { questionId: "q2", selectedIndex: 0 },
      ],
      questionsById,
      passPercent: 70,
    });
    expect(perfect.scorePercent).toBe(100);
    expect(perfect.passed).toBe(true);

    const half = gradeQuizAttempt({
      presented,
      answers: [
        { questionId: "q1", selectedIndex: 0 }, // wrong (original 2)
        { questionId: "q2", selectedIndex: 0 }, // right (original 1)
      ],
      questionsById,
      passPercent: 70,
    });
    expect(half.scorePercent).toBe(50);
    expect(half.passed).toBe(false);
    expect(half.perQuestion).toEqual([
      { questionId: "q1", correct: false },
      { questionId: "q2", correct: true },
    ]);
  });
});

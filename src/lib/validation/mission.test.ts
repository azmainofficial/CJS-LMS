import { describe, expect, it } from "vitest";
import {
  getPublishIssues,
  missionStep3Schema,
  missionStep4Schema,
  missionStep5Schema,
} from "./mission";

describe("missionStep3Schema", () => {
  it("accepts a valid YouTube URL with in-range pause points", () => {
    const res = missionStep3Schema.safeParse({
      youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
      durationSeconds: 300,
      pausePoints: [
        {
          timestampSeconds: 60,
          promptEn: "What is an LED?",
          promptBn: "LED কী?",
          options: [
            { en: "Light Emitting Diode", bn: "লাইট এমিটিং ডায়োড" },
            { en: "Battery", bn: "ব্যাটারি" },
          ],
          correctIndex: 0,
        },
      ],
    });
    expect(res.success).toBe(true);
  });

  it("rejects invalid YouTube URLs and pause timestamps >= durationSeconds", () => {
    const badUrl = missionStep3Schema.safeParse({
      youtubeUrl: "https://example.com/video",
      durationSeconds: 120,
      pausePoints: [],
    });
    expect(badUrl.success).toBe(false);

    const badTs = missionStep3Schema.safeParse({
      youtubeUrl: "dQw4w9WgXcQ",
      durationSeconds: 120,
      pausePoints: [
        {
          timestampSeconds: 120,
          promptEn: "Q?",
          promptBn: "প্রশ্ন?",
          options: [
            { en: "A", bn: "ক" },
            { en: "B", bn: "খ" },
          ],
          correctIndex: 0,
        },
      ],
    });
    expect(badTs.success).toBe(false);
  });
});

describe("missionStep4Schema & missionStep5Schema", () => {
  it("rejects out-of-range quiz correctIndex", () => {
    const res = missionStep4Schema.safeParse({
      passPercent: 70,
      shuffleQuestions: true,
      shuffleOptions: true,
      questions: [
        {
          promptEn: "Q?",
          promptBn: "প্রশ্ন?",
          options: [
            { en: "A", bn: "ক" },
            { en: "B", bn: "খ" },
          ],
          correctIndex: 2,
          hintEn: "Hint",
          hintBn: "ইঙ্গিত",
        },
      ],
    });
    expect(res.success).toBe(false);
  });

  it("transforms empty badgeId to null and bounds XP", () => {
    const ok = missionStep5Schema.safeParse({ xpReward: 50, badgeId: "" });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.badgeId).toBeNull();

    const tooHigh = missionStep5Schema.safeParse({ xpReward: 9999, badgeId: "" });
    expect(tooHigh.success).toBe(false);
  });
});

describe("getPublishIssues", () => {
  it("returns empty array when all publish invariants are met", () => {
    expect(
      getPublishIssues({
        titleEn: "Chapter 1",
        titleBn: "অধ্যায় ১",
        storyIntroEn: "Welcome!",
        storyIntroBn: "স্বাগতম!",
        physicalTaskEn: "Wire an LED",
        physicalTaskBn: "LED সংযোগ করো",
        video: { youtubeVideoId: "dQw4w9WgXcQ", durationSeconds: 240 },
        pausePoints: [{ timestampSeconds: 100 }],
        quizQuestionCount: 2,
      }),
    ).toEqual([]);
  });

  it("reports missing bilingual fields, video, and quiz questions", () => {
    const issues = getPublishIssues({
      titleEn: "Chapter 1",
      titleBn: "",
      storyIntroEn: "",
      storyIntroBn: "",
      physicalTaskEn: "",
      physicalTaskBn: "",
      video: null,
      pausePoints: [],
      quizQuestionCount: 0,
    });
    expect(issues).toEqual([
      "missingTitles",
      "missingStoryIntro",
      "missingPhysicalTask",
      "missingVideo",
      "missingQuizQuestions",
    ]);
  });
});

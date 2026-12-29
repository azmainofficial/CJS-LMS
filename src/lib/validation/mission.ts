import { z } from "zod";
import { extractYouTubeVideoId } from "@/lib/youtube";

/**
 * Shared client + server Zod validation for Milestone M3 Mission Authoring
 * (docs/08-v1-architecture-blueprint.md §5.5, §6.3, §6.4, §8 M3).
 */

const trimmedText = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);

export const bilingualOptionSchema = z.object({
  en: requiredText(300),
  bn: requiredText(300),
});

export const missionCreateDraftSchema = z.object({
  courseId: z.uuid(),
  titleEn: requiredText(160),
  titleBn: requiredText(160),
});

export const missionStep1Schema = z.object({
  titleEn: requiredText(160),
  titleBn: requiredText(160),
  storyIntroEn: trimmedText(4000),
  storyIntroBn: trimmedText(4000),
  storyOutroEn: trimmedText(4000),
  storyOutroBn: trimmedText(4000),
});

export const missionStep2Schema = z.object({
  physicalTaskEn: trimmedText(4000),
  physicalTaskBn: trimmedText(4000),
  keyTakeawayEn: trimmedText(1500),
  keyTakeawayBn: trimmedText(1500),
});

export const pausePointInputSchema = z
  .object({
    id: z.uuid().optional(),
    timestampSeconds: z.coerce.number().int().min(0).max(7199),
    promptEn: requiredText(500),
    promptBn: requiredText(500),
    options: z.array(bilingualOptionSchema).min(2).max(4),
    correctIndex: z.coerce.number().int().min(0).max(3),
    explanationEn: trimmedText(500).optional().default(""),
    explanationBn: trimmedText(500).optional().default(""),
  })
  .refine((p) => p.correctIndex < p.options.length, {
    message: "correctIndex out of range",
    path: ["correctIndex"],
  });

export const missionStep3Schema = z
  .object({
    youtubeUrl: z.string().trim().min(1),
    durationSeconds: z.coerce.number().int().min(1).max(7200),
    pausePoints: z.array(pausePointInputSchema).max(20),
  })
  .superRefine((data, ctx) => {
    if (!extractYouTubeVideoId(data.youtubeUrl)) {
      ctx.addIssue({
        code: "custom",
        path: ["youtubeUrl"],
        message: "invalidYoutubeUrl",
      });
    }
    data.pausePoints.forEach((pp, idx) => {
      if (pp.timestampSeconds >= data.durationSeconds) {
        ctx.addIssue({
          code: "custom",
          path: ["pausePoints", idx, "timestampSeconds"],
          message: "pauseTimestampOutOfRange",
        });
      }
    });
  });

export const quizQuestionInputSchema = z
  .object({
    id: z.uuid().optional(),
    promptEn: requiredText(500),
    promptBn: requiredText(500),
    options: z.array(bilingualOptionSchema).min(2).max(4),
    correctIndex: z.coerce.number().int().min(0).max(3),
    hintEn: trimmedText(400).optional().default(""),
    hintBn: trimmedText(400).optional().default(""),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "correctIndex out of range",
    path: ["correctIndex"],
  });

export const missionStep4Schema = z.object({
  passPercent: z.coerce.number().int().min(1).max(100),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  questions: z.array(quizQuestionInputSchema).max(30),
});

export const missionStep5Schema = z.object({
  xpReward: z.coerce.number().int().min(0).max(5000),
  badgeId: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
});

export type MissionStep1Input = z.infer<typeof missionStep1Schema>;
export type MissionStep2Input = z.infer<typeof missionStep2Schema>;
export type MissionStep3Input = z.infer<typeof missionStep3Schema>;
export type MissionStep4Input = z.infer<typeof missionStep4Schema>;
export type MissionStep5Input = z.infer<typeof missionStep5Schema>;
export type PausePointInput = z.infer<typeof pausePointInputSchema>;
export type QuizQuestionInput = z.infer<typeof quizQuestionInputSchema>;

export const PUBLISH_ISSUE_CODES = [
  "missingTitles",
  "missingStoryIntro",
  "missingPhysicalTask",
  "missingVideo",
  "invalidPauseTimestamps",
  "missingQuizQuestions",
] as const;

export type PublishIssueCode = (typeof PUBLISH_ISSUE_CODES)[number];

export interface PublishReadinessSnapshot {
  titleEn: string;
  titleBn: string;
  storyIntroEn: string;
  storyIntroBn: string;
  physicalTaskEn: string;
  physicalTaskBn: string;
  video: { youtubeVideoId: string; durationSeconds: number } | null;
  pausePoints: { timestampSeconds: number }[];
  quizQuestionCount: number;
}

/**
 * Pure publish invariant check used by BOTH `publishMission` (server)
 * and the mission editor checklist (UI).
 */
export function getPublishIssues(snapshot: PublishReadinessSnapshot): PublishIssueCode[] {
  const issues: PublishIssueCode[] = [];

  if (!snapshot.titleEn.trim() || !snapshot.titleBn.trim()) {
    issues.push("missingTitles");
  }
  if (!snapshot.storyIntroEn.trim() || !snapshot.storyIntroBn.trim()) {
    issues.push("missingStoryIntro");
  }
  if (!snapshot.physicalTaskEn.trim() || !snapshot.physicalTaskBn.trim()) {
    issues.push("missingPhysicalTask");
  }
  if (!snapshot.video || !extractYouTubeVideoId(snapshot.video.youtubeVideoId) || snapshot.video.durationSeconds < 1) {
    issues.push("missingVideo");
  } else if (
    snapshot.pausePoints.some(
      (pp) => pp.timestampSeconds < 0 || pp.timestampSeconds >= snapshot.video!.durationSeconds,
    )
  ) {
    issues.push("invalidPauseTimestamps");
  }
  if (snapshot.quizQuestionCount < 1) {
    issues.push("missingQuizQuestions");
  }

  return issues;
}

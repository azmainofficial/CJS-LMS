"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, gte, isNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  coinEvents,
  quizAttempts,
  quizQuestions,
  quizzes,
  theoryVideos,
  users,
  videoProgress,
} from "@/db/schema";
import { hasStudentMissionAccess, requireRole } from "@/lib/dal";
import { getEconomySettings } from "@/lib/economy-store";
import {
  buildQuizAttemptPayload,
  gradeQuizAttempt,
  type SanitizedQuizQuestion,
} from "@/lib/quiz";
import { isUuid } from "@/lib/uuid";

const MAX_DAILY_ATTEMPTS = 30;

export type StartQuizResult =
  | {
      ok: true;
      attemptId: string;
      attemptNumber: number;
      passPercent: number;
      questions: SanitizedQuizQuestion[];
    }
  | {
      ok: false;
      error:
        | "invalidInput"
        | "forbidden"
        | "videoIncomplete"
        | "quizNotFound"
        | "dailyLimitReached"
        | "unknown";
    };

/**
 * Starts a fresh shuffled quiz attempt (docs/08-v1-architecture-blueprint.md §6.4).
 * Enforces mission access + completed theory video server-side.
 * Returned payload NEVER contains `correctIndex`.
 */
export async function startQuizAttempt(missionId: string): Promise<StartQuizResult> {
  const student = await requireRole("student");
  if (!isUuid(missionId)) return { ok: false, error: "invalidInput" };

  try {
    const db = getDb();

    const canAccess = await hasStudentMissionAccess(student.id, missionId);
    if (!canAccess) return { ok: false, error: "forbidden" };

    // Verify theory video is completed server-side before unlocking the quiz.
    const [video] = await db
      .select({ id: theoryVideos.id })
      .from(theoryVideos)
      .where(eq(theoryVideos.missionId, missionId))
      .limit(1);

    if (video) {
      const [prog] = await db
        .select({ completedAt: videoProgress.completedAt })
        .from(videoProgress)
        .where(and(eq(videoProgress.studentId, student.id), eq(videoProgress.videoId, video.id)))
        .limit(1);
      if (!prog?.completedAt) return { ok: false, error: "videoIncomplete" };
    }

    const [quiz] = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.missionId, missionId))
      .limit(1);
    if (!quiz) return { ok: false, error: "quizNotFound" };

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quiz.id))
      .orderBy(asc(quizQuestions.position));
    if (questions.length === 0) return { ok: false, error: "quizNotFound" };

    // Rate limit: <= 30 quiz starts per 24 hours per student (docs/08 §7).
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [dailyCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.studentId, student.id), gte(quizAttempts.startedAt, since)));

    if ((dailyCount?.count ?? 0) >= MAX_DAILY_ATTEMPTS) {
      return { ok: false, error: "dailyLimitReached" };
    }

    const [maxAttempt] = await db
      .select({ maxNum: max(quizAttempts.attemptNumber) })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.quizId, quiz.id), eq(quizAttempts.studentId, student.id)));

    const attemptNumber = (maxAttempt?.maxNum ?? 0) + 1;
    const { presented, sanitized } = buildQuizAttemptPayload(questions, {
      shuffleQuestions: quiz.shuffleQuestions,
      shuffleOptions: quiz.shuffleOptions,
    });

    const [created] = await db
      .insert(quizAttempts)
      .values({
        quizId: quiz.id,
        studentId: student.id,
        attemptNumber,
        presented,
      })
      .returning({ id: quizAttempts.id });

    if (!created) return { ok: false, error: "unknown" };

    return {
      ok: true,
      attemptId: created.id,
      attemptNumber,
      passPercent: quiz.passPercent,
      questions: sanitized,
    };
  } catch (error) {
    console.error("startQuizAttempt failed:", error);
    return { ok: false, error: "unknown" };
  }
}

const submitQuizSchema = z.object({
  attemptId: z.uuid(),
  answers: z
    .array(
      z.object({
        questionId: z.uuid(),
        selectedIndex: z.number().int().min(0).max(3),
      }),
    )
    .min(1)
    .max(30),
});

export type SubmitQuizResult =
  | {
      ok: true;
      scorePercent: number;
      passed: boolean;
      correctCount: number;
      totalCount: number;
      perQuestion: { questionId: string; correct: boolean }[];
    }
  | { ok: false; error: "invalidInput" | "notFound" | "alreadySubmitted" | "unknown" };

/**
 * Grades a quiz attempt server-side (docs/08 §6.4).
 * Never awards XP (D1); passing unlocks the hands-on submission step.
 */
export async function submitQuizAttempt(input: {
  attemptId: string;
  answers: { questionId: string; selectedIndex: number }[];
}): Promise<SubmitQuizResult> {
  const student = await requireRole("student");
  const parsed = submitQuizSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };

  try {
    const db = getDb();

    const [attempt] = await db
      .select()
      .from(quizAttempts)
      .where(
        and(eq(quizAttempts.id, parsed.data.attemptId), eq(quizAttempts.studentId, student.id)),
      )
      .limit(1);
    if (!attempt) return { ok: false, error: "notFound" };
    if (attempt.submittedAt) return { ok: false, error: "alreadySubmitted" };

    const [quiz] = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.id, attempt.quizId))
      .limit(1);
    if (!quiz) return { ok: false, error: "notFound" };

    const canAccess = await hasStudentMissionAccess(student.id, quiz.missionId);
    if (!canAccess) return { ok: false, error: "notFound" };

    const questions = await db
      .select({ id: quizQuestions.id, correctIndex: quizQuestions.correctIndex })
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quiz.id));

    const questionsById = new Map(questions.map((q) => [q.id, { correctIndex: q.correctIndex }]));

    const graded = gradeQuizAttempt({
      presented: attempt.presented,
      answers: parsed.data.answers,
      questionsById,
      passPercent: quiz.passPercent,
    });

    const updated = await db
      .update(quizAttempts)
      .set({
        answers: parsed.data.answers,
        scorePercent: graded.scorePercent,
        passed: graded.passed,
        submittedAt: new Date(),
      })
      .where(and(eq(quizAttempts.id, attempt.id), isNull(quizAttempts.submittedAt)))
      .returning({ id: quizAttempts.id });

    if (updated.length === 0) {
      return { ok: false, error: "alreadySubmitted" };
    }

    // v2.1: Idempotent bonus coins for passing a quiz on the very first try
    if (graded.passed && attempt.attemptNumber === 1) {
      await db.transaction(async (tx) => {
        const economy = await getEconomySettings(tx);
        if (economy.firstTryQuizCoins <= 0) return;

        const inserted = await tx
          .insert(coinEvents)
          .values({
            studentId: student.id,
            amount: economy.firstTryQuizCoins,
            reason: "first_try_quiz",
            refId: quiz.id,
          })
          .onConflictDoNothing()
          .returning({ id: coinEvents.id });

        if (inserted.length > 0) {
          await tx
            .update(users)
            .set({
              coins: sql`${users.coins} + ${economy.firstTryQuizCoins}`,
              updatedAt: new Date(),
            })
            .where(eq(users.id, student.id));
        }
      });
    }

    revalidatePath(`/student/missions/${quiz.missionId}`);
    revalidatePath("/student");
    revalidatePath("/student/shop");
    return { ok: true, ...graded };
  } catch (error) {
    console.error("submitQuizAttempt failed:", error);
    return { ok: false, error: "unknown" };
  }
}

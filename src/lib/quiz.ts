/**
 * Pure quiz shuffling, sanitization, and grading helpers
 * (docs/08-v1-architecture-blueprint.md §6.4, §9).
 *
 * Security invariant: `SanitizedQuizQuestion` NEVER includes `correctIndex`.
 */

export interface RawQuizQuestion {
  id: string;
  promptEn: string;
  promptBn: string;
  options: { en: string; bn: string }[];
  correctIndex: number;
  hintEn: string;
  hintBn: string;
}

export interface PresentedQuestionRef {
  questionId: string;
  optionOrder: number[];
}

export interface SanitizedQuizQuestion {
  questionId: string;
  promptEn: string;
  promptBn: string;
  options: { en: string; bn: string }[];
  hintEn: string;
  hintBn: string;
}

export interface SubmittedQuizAnswer {
  questionId: string;
  selectedIndex: number;
}

export interface GradedQuizResult {
  scorePercent: number;
  passed: boolean;
  correctCount: number;
  totalCount: number;
  perQuestion: { questionId: string; correct: boolean }[];
}

function fisherYates<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds the `presented` snapshot (stored in `quiz_attempts.presented`) and
 * the sanitized browser payload (which omits `correctIndex`).
 */
export function buildQuizAttemptPayload(
  questions: RawQuizQuestion[],
  opts: { shuffleQuestions: boolean; shuffleOptions: boolean; rng?: () => number },
): {
  presented: PresentedQuestionRef[];
  sanitized: SanitizedQuizQuestion[];
} {
  const rng = opts.rng ?? Math.random;
  const orderedQuestions = opts.shuffleQuestions ? fisherYates(questions, rng) : [...questions];

  const presented: PresentedQuestionRef[] = [];
  const sanitized: SanitizedQuizQuestion[] = [];

  for (const q of orderedQuestions) {
    const indices = q.options.map((_, idx) => idx);
    const optionOrder = opts.shuffleOptions ? fisherYates(indices, rng) : indices;

    presented.push({ questionId: q.id, optionOrder });
    sanitized.push({
      questionId: q.id,
      promptEn: q.promptEn,
      promptBn: q.promptBn,
      options: optionOrder.map((origIdx) => q.options[origIdx]),
      hintEn: q.hintEn,
      hintBn: q.hintBn,
    });
  }

  return { presented, sanitized };
}

/**
 * Grades student answers by mapping each selected displayed index back through
 * `presented.optionOrder` to compare against the original `correctIndex`.
 */
export function gradeQuizAttempt(params: {
  presented: PresentedQuestionRef[];
  answers: SubmittedQuizAnswer[];
  questionsById: Map<string, { correctIndex: number }>;
  passPercent: number;
}): GradedQuizResult {
  const answerMap = new Map(params.answers.map((a) => [a.questionId, a.selectedIndex]));
  let correctCount = 0;
  const perQuestion: { questionId: string; correct: boolean }[] = [];

  for (const ref of params.presented) {
    const q = params.questionsById.get(ref.questionId);
    const chosenDisplayedIdx = answerMap.get(ref.questionId);
    const originalIdx =
      chosenDisplayedIdx !== undefined ? ref.optionOrder[chosenDisplayedIdx] : undefined;
    const correct = q !== undefined && originalIdx === q.correctIndex;
    if (correct) correctCount += 1;
    perQuestion.push({ questionId: ref.questionId, correct });
  }

  const totalCount = params.presented.length;
  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = scorePercent >= params.passPercent;

  return { scorePercent, passed, correctCount, totalCount, perQuestion };
}

import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import { calculateExamCostUnits } from '@/lib/pointUnits';
import { findFlaggedQuestions, findMissedQuestions } from './scoreAttempt';

export type RetakeOption = { itemCount: number; costUnits: number };

export type RetakeOptions = {
  /** Every question again, in a new order. */
  shuffled: RetakeOption;
  /** Only the ones missed. Null when nothing was missed. */
  missed: RetakeOption | null;
  /** Only the ones flagged. Null when none, or every question, is flagged (the shuffled retake covers that). */
  flagged: RetakeOption | null;
};

function toOption(itemCount: number): RetakeOption {
  return { itemCount, costUnits: calculateExamCostUnits(itemCount) };
}

/**
 * What the retake buttons offer and cost. A retake is a new attempt and is
 * charged like one: a unit per item, so retaking only the missed or flagged
 * ones costs only for those.
 */
export function buildRetakeOptions(questions: readonly AttemptQuestion[], answers: readonly AttemptAnswer[]): RetakeOptions {
  const missedCount = findMissedQuestions(questions, answers).length;
  const flaggedCount = findFlaggedQuestions(questions, answers).length;
  return {
    shuffled: toOption(questions.length),
    missed: missedCount > 0 ? toOption(missedCount) : null,
    flagged: flaggedCount > 0 && flaggedCount < questions.length ? toOption(flaggedCount) : null,
  };
}

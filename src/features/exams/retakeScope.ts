import type { ExamAttempt } from '@/db/records';
import { calculateExamCostUnits } from '@/lib/pointUnits';

/** Which questions an attempt was built from. */
export type RetakeScope = 'topic' | 'all' | 'missed' | 'flagged';

/**
 * Which questions a retake takes from its source attempt, read from what the
 * row already stores (there is no column for it):
 * - no source attempt: it was drawn from the topic;
 * - `onlyMissed`: the questions the source got wrong;
 * - charged for every question of the source: all of them, reshuffled;
 * - charged for any other count: the questions the student flagged.
 *
 * The last rule holds because flags cannot change once an attempt is finished,
 * and because a flagged retake is never offered when every question is
 * flagged (that case is the shuffled retake). `savePendingRetake` keeps to it.
 */
export function resolveRetakeScope(
  attempt: Pick<ExamAttempt, 'sourceAttemptId' | 'onlyMissed' | 'unitsCharged'>,
  sourceQuestionCount: number,
): RetakeScope {
  if (attempt.sourceAttemptId === null) return 'topic';
  if (attempt.onlyMissed) return 'missed';
  if (sourceQuestionCount >= 1 && attempt.unitsCharged === calculateExamCostUnits(sourceQuestionCount)) return 'all';
  return 'flagged';
}

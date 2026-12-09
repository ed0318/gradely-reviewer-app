import type { MostMissedQuestion } from './weakSpots';

/** The questions of Most missed that were last missed in one finished attempt: what its header opens. */
export type MostMissedGroup = {
  sourceAttemptId: string;
  examName: string;
  /** When the source attempt was finished. */
  finishedAt: number;
  /** Items missed in the whole source attempt, not only the questions listed here. */
  missedItemCount: number;
  /** In ranking order, so the most-missed question of the group is first. */
  questions: MostMissedQuestion[];
};

/**
 * Groups the ranked list by the attempt each question was last missed in. A group sits where its
 * first question sits in the ranking, so grouping a prefix of the list never moves a group
 * when the rest of the list is added after it.
 */
export function groupMostMissedBySourceAttempt(questions: readonly MostMissedQuestion[]): MostMissedGroup[] {
  const groups = new Map<string, MostMissedGroup>();
  for (const question of questions) {
    const { attemptId, missedItemCount } = question.source;
    const group = groups.get(attemptId);
    if (group) {
      group.questions.push(question);
      continue;
    }
    groups.set(attemptId, {
      sourceAttemptId: attemptId,
      examName: question.examName,
      finishedAt: question.lastMissedAt,
      missedItemCount,
      questions: [question],
    });
  }
  return [...groups.values()];
}

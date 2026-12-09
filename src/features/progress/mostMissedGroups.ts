import type { MostMissedQuestion } from './weakSpots';

/** The questions of Most missed that one retake brings back: the missed items of one finished attempt. */
export type MostMissedGroup = {
  sourceAttemptId: string;
  examName: string;
  /** Opens the exam from the group's header. */
  examId: string;
  /** Null once the topic is deleted. */
  topicTitle: string | null;
  /** When the source attempt was finished. */
  finishedAt: number;
  /** The same for every question in the group. */
  retake: MostMissedQuestion['retake'];
  /** In ranking order, so the most-missed question of the group is first. */
  questions: MostMissedQuestion[];
};

/**
 * Groups the ranked list by the attempt a retake would come from. A group sits where its
 * first question sits in the ranking, so grouping a prefix of the list never moves a group
 * when the rest of the list is added after it.
 */
export function groupMostMissedByRetake(questions: readonly MostMissedQuestion[]): MostMissedGroup[] {
  const groups = new Map<string, MostMissedGroup>();
  for (const question of questions) {
    const { sourceAttemptId } = question.retake;
    const group = groups.get(sourceAttemptId);
    if (group) {
      group.questions.push(question);
      continue;
    }
    groups.set(sourceAttemptId, {
      sourceAttemptId,
      examName: question.examName,
      examId: question.examId,
      topicTitle: question.topicTitle,
      finishedAt: question.lastMissedAt,
      retake: question.retake,
      questions: [question],
    });
  }
  return [...groups.values()];
}

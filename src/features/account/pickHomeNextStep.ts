import type { TopicListItem } from '@/db/records';
import type { UpNextAttempt } from '@/db/repositories/attempts';

/** What Home's Next step card offers. `null`: nothing to offer yet (the topics are still being read, or could not be). */
export type HomeNextStep =
  | { kind: 'exam'; upNext: UpNextAttempt }
  | { kind: 'firstTopic' }
  | { kind: 'addQuestions'; topicId: string; topicTitle: string }
  | { kind: 'newExam'; topicId: string; topicTitle: string; itemCount: number };

export type PickHomeNextStepInput = {
  upNext: UpNextAttempt | null;
  /** The newest topics, newest first (Home reads three). */
  recentTopics: readonly TopicListItem[];
  topicsStatus: 'loading' | 'ready' | 'error' | 'retrying';
};

/**
 * First match wins: an exam in progress, ready or scheduled; no topics; the newest topic with no questions (when none of
 * the recent ones has any); a new exam from the newest topic that has questions. Topic rows wait for a finished topics
 * read, so the card never says "Make a topic" while the read is out or has failed.
 */
export function pickHomeNextStep({ upNext, recentTopics, topicsStatus }: PickHomeNextStepInput): HomeNextStep | null {
  if (upNext) return { kind: 'exam', upNext };
  if (topicsStatus !== 'ready') return null;
  if (recentTopics.length === 0) return { kind: 'firstTopic' };
  const withQuestions = recentTopics.find((topic) => topic.questionCount > 0);
  if (!withQuestions) return { kind: 'addQuestions', topicId: recentTopics[0].id, topicTitle: recentTopics[0].title };
  return { kind: 'newExam', topicId: withQuestions.id, topicTitle: withQuestions.title, itemCount: withQuestions.questionCount };
}

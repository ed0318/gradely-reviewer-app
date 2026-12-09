import type { FinishedAttemptItem } from '@/db/repositories/attempts';
import { WEAK_SPOTS_WINDOW } from './weakSpots';

/**
 * The Weak spots topic filter, as pure functions over the attempt index (every finished attempt, newest first,
 * each with its topic's title now). The hook reads the index once; the menu's options and the window of attempts
 * a choice looks at are both worked out from it in memory.
 */

/** The choice that means "no filter". Topic ids are generated, so none can equal it. */
export const ALL_TOPICS = '__all_topics__';

/** One finished attempt of the index. `topicTitle` is null once the topic is deleted, or when the exam has no topic. */
export type IndexedAttempt = { attempt: FinishedAttemptItem; topicTitle: string | null };

export type TopicOption = { topicId: string; title: string; attemptCount: number };

export type TopicFilterOptions = {
  /** Every finished attempt, including those of deleted topics. */
  allCount: number;
  /** Topics with at least one finished attempt, the most recently worked on first. */
  topics: TopicOption[];
};

const finishedAtOf = (entry: IndexedAttempt): number => entry.attempt.finishedAt ?? 0;

/**
 * All topics, then one option per topic that still exists, with its attempt count. Order: the topic with the
 * newest finished attempt first; a tie goes to the title, then the id, so the menu never wobbles. Two topics
 * with the same title are both listed. An attempt whose topic is deleted counts under All topics only.
 */
export function buildTopicOptions(index: readonly IndexedAttempt[]): TopicFilterOptions {
  const byTopic = new Map<string, TopicOption & { newestAt: number }>();
  for (const entry of index) {
    const { topicId } = entry.attempt;
    if (topicId === null || entry.topicTitle === null) continue;
    const found = byTopic.get(topicId) ?? { topicId, title: entry.topicTitle, attemptCount: 0, newestAt: 0 };
    found.attemptCount += 1;
    found.newestAt = Math.max(found.newestAt, finishedAtOf(entry));
    byTopic.set(topicId, found);
  }
  const topics = [...byTopic.values()]
    .sort((a, b) => b.newestAt - a.newestAt || a.title.localeCompare(b.title) || a.topicId.localeCompare(b.topicId))
    .map(({ topicId, title, attemptCount }) => ({ topicId, title, attemptCount }));
  return { allCount: index.length, topics };
}

/** The newest 30 attempts of the chosen topic, or of everything. Keeps the index order (newest first). */
export function selectWeakSpotsWindow(index: readonly IndexedAttempt[], choice: string): IndexedAttempt[] {
  const inScope = choice === ALL_TOPICS ? index : index.filter((entry) => entry.attempt.topicId === choice && entry.topicTitle !== null);
  return inScope.slice(0, WEAK_SPOTS_WINDOW);
}

/** A choice is available while it is All topics, or a topic that is still in the menu. */
export function isChoiceAvailable(options: TopicFilterOptions, choice: string): boolean {
  return choice === ALL_TOPICS || options.topics.some((topic) => topic.topicId === choice);
}

/** What a choice covers: the topic's title (null at All) and how many attempts it has in the index. */
export function describeChoice(options: TopicFilterOptions, choice: string): { title: string | null; attemptCount: number } {
  const topic = options.topics.find((candidate) => candidate.topicId === choice);
  return topic === undefined ? { title: null, attemptCount: options.allCount } : { title: topic.title, attemptCount: topic.attemptCount };
}

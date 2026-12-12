import type { WeakSpotsTopicMenu } from '@/db/repositories/narrowReadRecords';

/**
 * The Weak spots topic filter, as pure functions over the topic menu (the count of every finished attempt and one
 * entry per topic that still exists, from `listWeakSpotsTopicMenu`). The hook reads the menu once; the window of
 * attempts a choice looks at is a read of its own (`listWeakSpotsWindow`).
 */

/** The choice that means "no filter". Topic ids are generated, so none can equal it. */
export const ALL_TOPICS = '__all_topics__';

export type TopicOption = { topicId: string; title: string; attemptCount: number };

export type TopicFilterOptions = {
  /** Every finished attempt, including those of deleted topics. */
  allCount: number;
  /** Topics with at least one finished attempt, the most recently worked on first. */
  topics: TopicOption[];
};

/**
 * The menu as the filter draws it: the count under All topics, then one option per topic that still exists, in the
 * menu's order (newest finished attempt first; a tie goes to the title, then the id, so the menu never wobbles). Two
 * topics with the same title are both listed. An attempt whose topic is deleted counts under All topics only.
 */
export function buildTopicOptions(menu: WeakSpotsTopicMenu): TopicFilterOptions {
  return { allCount: menu.allCount, topics: menu.topics.map(({ topicId, title, attemptCount }) => ({ topicId, title, attemptCount })) };
}

/** A choice is available while it is All topics, or a topic that is still in the menu. */
export function isChoiceAvailable(options: TopicFilterOptions, choice: string): boolean {
  return choice === ALL_TOPICS || options.topics.some((topic) => topic.topicId === choice);
}

/** What a choice covers: the topic's title (null at All) and how many attempts it has in the menu. */
export function describeChoice(options: TopicFilterOptions, choice: string): { title: string | null; attemptCount: number } {
  const topic = options.topics.find((candidate) => candidate.topicId === choice);
  return topic === undefined ? { title: null, attemptCount: options.allCount } : { title: topic.title, attemptCount: topic.attemptCount };
}

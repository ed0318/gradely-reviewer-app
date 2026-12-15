import { ALL_TOPICS, type TopicFilterOptions } from './weakSpotsTopicFilter';

/** What Progress does with a topic it was sent to (`topicId` route param, from the Topic screen's See progress link). */
export type TopicLinkOutcome =
  /** The menu is not read yet, so the topic cannot be told from one with no finished exam: wait. */
  | { kind: 'wait' }
  /** The topic has a finished exam: choose it in the TOPIC field. */
  | { kind: 'choose'; topicId: string }
  /** The topic has no finished exam: stay on All topics and say so. */
  | { kind: 'noFinishedExam'; topicId: string };

export function resolveTopicLink(topicId: string, options: TopicFilterOptions | null): TopicLinkOutcome {
  if (options === null) return { kind: 'wait' };
  const isInMenu = options.topics.some((topic) => topic.topicId === topicId);
  return isInMenu ? { kind: 'choose', topicId } : { kind: 'noFinishedExam', topicId };
}

/** The first value of a route param: expo-router gives an array when the key repeats. A blank or the "All topics" token is no topic. */
export function readTopicParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === undefined || first === '' || first === ALL_TOPICS ? null : first;
}

/** "{topic} has no finished exam yet. Showing all topics." The title is unknown while it is read, or when the topic is gone. */
export function formatNoFinishedExamNote(topicTitle: string | null): string {
  return `${topicTitle ?? 'This topic'} has no finished exam yet. Showing all topics.`;
}

import { openDatabase } from '@/db/client';
import type { Topic, TopicListItem } from '@/db/records';
import { countExamsByTopic } from '@/db/repositories/exams';
import { getTopic, listTopicsPage } from '@/db/repositories/topics';
import type { FeedPage, FeedPageRequest } from '@/lib/query/usePagedQuery';
import type { QueryKey, QueryPrefix } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { TOPICS_SIGNAL_ROOTS } from './topicsChangeSignal';

/**
 * The topic reads and their keys. Built only from repository reads, so they work with no network
 * (nothing here imports `src/api`). The key holds everything that decides the answer.
 */

/** Every held topic feed, whatever its page size (the Home strip and the Topics tab hold one each). */
export const TOPICS_LIST_PREFIX = [QUERY_ROOTS.topics, 'list'] as const satisfies QueryPrefix;
export const topicsListKey = (pageSize: number) => [QUERY_ROOTS.topics, 'list', { pageSize }] as const satisfies QueryKey;
export const topicSummaryKey = (topicId: string) => [QUERY_ROOTS.topics, 'summary', { topicId }] as const satisfies QueryKey;
/** The new-exam topic picker's read (owned by the exams wave); named here because topic saves mark it stale. */
export const TOPICS_EXAM_CHOICE_PREFIX = [QUERY_ROOTS.topics, 'examChoice'] as const satisfies QueryPrefix;

/** What `removeTopic` leaves stale besides the topic lists it updates itself: the topic roots, plus the exams and progress its exams draw. */
export const REMOVED_TOPIC_STALE_ROOTS: readonly QueryPrefix[] = [...TOPICS_SIGNAL_ROOTS, QUERY_ROOTS.exams, QUERY_ROOTS.progress];
/** Not marked stale by a topic save that has just updated the topic lists itself, nor the open question editor (it keeps its draft). */
export const KEPT_BY_TOPIC_SAVE: readonly QueryPrefix[] = [TOPICS_LIST_PREFIX, [QUERY_ROOTS.questions, 'detail']];
/** The same for a delete, which also leaves alone an exam being taken and its results. */
export const KEPT_BY_TOPIC_DELETE: readonly QueryPrefix[] = [...KEPT_BY_TOPIC_SAVE, [QUERY_ROOTS.exams, 'attempt'], [QUERY_ROOTS.exams, 'results']];

/** The topic's own row and how many exams came from it. `topic` is null for a topic that is gone. */
export type TopicSummaryRead = { topic: Topic | null; examCount: number };

/** A page of the Topics list, most recently edited first. A full page means there may be more. */
export async function readTopicsPage({ offset, limit }: FeedPageRequest): Promise<FeedPage<TopicListItem>> {
  const items = await listTopicsPage(await openDatabase(), { limit, offset });
  return { items, hasMore: items.length === limit };
}

/**
 * SQLite cannot cancel a statement, so a read that is told to stop only skips the statements it has not sent yet.
 * The answer of a read that was aborted is dropped by the query, so what is thrown here is never shown.
 */
export function throwIfAbandoned(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('read abandoned');
}

/** The topic and its exam count. */
export async function readTopicSummary(topicId: string, signal: AbortSignal): Promise<TopicSummaryRead> {
  const database = await openDatabase();
  const topic = await getTopic(database, topicId);
  throwIfAbandoned(signal);
  return { topic, examCount: topic ? await countExamsByTopic(database, topicId) : 0 };
}

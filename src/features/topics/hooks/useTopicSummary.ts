import { useCallback, useMemo } from 'react';
import type { Topic } from '@/db/records';
import { updateQueryData, useLocalQuery } from '@/lib/query';
import { headerSavedInSummary } from '../cache';
import { readTopicSummary, topicSummaryKey, type TopicHeaderFields, type TopicSummaryRead } from '../queries';

export type TopicSummaryState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  | { status: 'ready'; topic: TopicHeaderFields; examCount: number };

/**
 * The topic's header: its own row and how many exams came from it. Read when the screen opens, and again only
 * when a save marks it stale. A rename already puts its result here (see `renameTopic`).
 */
export function useTopicSummary(topicId: string) {
  const query = useLocalQuery({ queryKey: topicSummaryKey(topicId), queryFn: (signal) => readTopicSummary(topicId, signal) });
  const { data, error, isFetching, refetch } = query;

  const state = useMemo<TopicSummaryState>(() => {
    if (data) return data.topic ? { status: 'ready', topic: data.topic, examCount: data.examCount } : { status: 'missing' };
    return error !== null && !isFetching ? { status: 'error' } : { status: 'loading' };
  }, [data, error, isFetching]);

  /** Shows a rename at once, without reading the topic again. The same change `renameTopic` makes, so a second call changes nothing. */
  const applyHeader = useCallback(
    (header: Pick<Topic, 'title' | 'subjectLabel' | 'generalDirections'>) => updateQueryData<TopicSummaryRead>(topicSummaryKey(topicId), headerSavedInSummary(header)),
    [topicId],
  );

  return { state, retry: refetch, applyHeader };
}

import { useState } from 'react';
import type { TopicListItem } from '@/db/records';
import { usePagedQuery, useWhenChanged } from '@/lib/query';
import { readTopicsPage, topicsListKey } from '../queries';

export type TopicsListState = {
  items: TopicListItem[];
  /** `retrying` is Try again after a failed read: the section shows it inline, so Home never goes back to its skeleton. */
  status: 'loading' | 'ready' | 'error' | 'retrying';
  hasMore: boolean;
};

/**
 * Topics, most recently edited first, a page at a time. Read when the screen opens and again only when a save
 * marks the list stale: a re-read keeps as many rows as were showing, so the list does not jump back to the top.
 */
export function useTopicsList(pageSize: number) {
  const feed = usePagedQuery({ queryKey: topicsListKey(pageSize), pageSize, fetchPage: readTopicsPage });
  const [isRetrying, setIsRetrying] = useState(false);
  // Try again is over once its read is.
  useWhenChanged([feed.loading], () => {
    if (!feed.loading) setIsRetrying(false);
  });

  const retry = () => {
    setIsRetrying(true);
    feed.retry();
  };

  // The skeleton shows only with nothing to show; a failed read leaves the rows held up and is an error only without any.
  const hasFailed = !feed.loading && feed.lastFailure !== null && feed.rows.length === 0;
  const isLoadingFirstRows = feed.loading && feed.rows.length === 0;
  const status: TopicsListState['status'] = hasFailed ? 'error' : isLoadingFirstRows ? (isRetrying ? 'retrying' : 'loading') : 'ready';
  // A read or a page that failed behind rows already held: the rows stay up, and paging stops until Try again.
  const hasMoreFailed = !feed.loading && !feed.loadingMore && feed.lastFailure !== null && feed.rows.length > 0;
  return { items: feed.rows, status, hasMore: feed.hasMore, hasMoreFailed, loadMore: feed.loadMore, retry };
}

import { useMemo, useState } from 'react';
import type { ListSort } from '@/components/SearchSortControls';
import { arrangeTopics, describeTopicCount } from '../topicsListView';
import { useTopicsList } from './useTopicsList';

/** More topics than a person will write: the read is one page, so the search and the order see them all. */
const EVERY_TOPIC = 100_000;

/**
 * The Topics tab: every topic on the phone, searched by name and ordered by last
 * edit. The rows come from the same read as Home's strip (without its limit), so
 * the search and the order are worked out here, in memory.
 */
export function useTopicsSearchList() {
  const list = useTopicsList(EVERY_TOPIC);
  const [searchText, setSearchText] = useState('');
  const [sort, setSort] = useState<ListSort>('newest');
  const searchTerm = searchText.trim();
  const topics = useMemo(() => arrangeTopics(list.items, searchTerm, sort), [list.items, searchTerm, sort]);
  return {
    // Home's strip shows Try again inline (`retrying`); the Topics tab and the picker go back to their skeleton as they always did.
    status: list.status === 'retrying' ? ('loading' as const) : list.status,
    retry: list.retry,
    hasMoreFailed: list.hasMoreFailed,
    topics,
    searchText,
    searchTerm,
    sort,
    setSearchText,
    setSort,
    /** No topic at all, as against a search that matched nothing. */
    hasNoTopics: list.status === 'ready' && list.items.length === 0,
    hasNoMatches: list.status === 'ready' && list.items.length > 0 && topics.length === 0,
    countText: describeTopicCount(topics.length, list.items.length),
  };
}

import { useState } from 'react';
import { useLocalQuery } from '@/lib/query';
import { readWeakSpots, startWeakSpotsReads, weakSpotsKey } from '../queries';
import type { WeakSpots } from '../weakSpots';
import { isChoiceAvailable, type TopicFilterOptions } from '../weakSpotsTopicFilter';

export type WeakSpotsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; weakSpots: WeakSpots };

export type WeakSpotsRead = WeakSpotsState & {
  /** The menu's options. Null until the first index read is done; kept while a later read (Try again too) is out. */
  options: TopicFilterOptions | null;
  retry: () => void;
};

/**
 * Weak spots for a topic filter's choice, as the query `['progress', 'weakSpots', { choice }]`. It reads when
 * the screen opens, when a change elsewhere marks it stale (the exams signal's `progress` root; read when the
 * tab is in front) and on Try again, and not on a plain return to the tab: the attempt index (which gives the
 * menu its options), then the content of the choice's window. A change of choice alone keeps the index and
 * reads only the content. Numbers are shown only for the choice they were read for, so a change never shows
 * the old topic's numbers under the new label; a refresh of the same choice keeps its numbers meanwhile.
 * Each attempt's content is kept for as long as its index is, so switching between topics reads an attempt once.
 * When a read finds the choice's topic gone it reads no content and calls `onChoiceGone` with the fresh
 * options: the caller puts the choice back on All topics, which reads again.
 */
export function useWeakSpots(choice: string, onChoiceGone: (options: TopicFilterOptions) => void): WeakSpotsRead {
  const [options, setOptions] = useState<TopicFilterOptions | null>(null);
  const [reads] = useState(startWeakSpotsReads);
  const { data, error, isFetching, refetch } = useLocalQuery({
    queryKey: weakSpotsKey(choice),
    queryFn: (signal) => readWeakSpots(reads, choice, signal, { onOptions: setOptions, onChoiceGone }),
  });

  const isStale = options !== null && !isChoiceAvailable(options, choice);
  if (data?.weakSpots && data.choice === choice && !isStale) return { status: 'ready', weakSpots: data.weakSpots, options, retry: refetch };
  return { status: error !== null && !isFetching ? 'error' : 'loading', options, retry: refetch };
}

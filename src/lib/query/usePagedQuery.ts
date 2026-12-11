import { useEffect, useRef, useState } from 'react';
import { STALE, type FeedData, type QueryKey, type Updater } from './queryKeys';
import { logQuery } from './queryLog';
import { useQueryObserver } from './queryObservers';
import { useWhenChanged } from './useWhenChanged';

export type FeedPage<T> = { items: T[]; hasMore: boolean };
export type FeedPageRequest = { offset: number; limit: number; signal: AbortSignal };

/**
 * A list read a page at a time: the first `pageSize` rows, then `pageSize` more
 * each time the list nears its end. A different key (search, filter, page
 * size) is a different feed and starts from the top. A re-read of the same
 * feed (an invalidation, once the screen is in front; `refetch`) reads rows 0
 * up to however many are held in one call, so the scroll position survives.
 * A `loadMore` still out when a re-read starts belongs to the old rows and is dropped.
 */
export function usePagedQuery<T>(opts: {
  queryKey: QueryKey;
  pageSize: number;
  fetchPage: (request: FeedPageRequest) => Promise<FeedPage<T>>;
  enabled?: boolean;
}) {
  const { queryKey, pageSize, fetchPage, enabled = true } = opts;
  const key = JSON.stringify(queryKey);
  const [rows, setRows] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const reading = useRef(false);
  const readKey = useRef<string | null>(null);
  const moreController = useRef<AbortController | null>(null);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });
  /** The rows on screen, set with them, for updates and the next page's offset. */
  const held = useRef<FeedData<T> | null>(null);
  const hold = (next: FeedData<T>) => {
    held.current = next;
    setRows(next.rows);
    setHasMore(next.hasMore);
  };

  // A feed is loading from the render that asks for it; a "more" still out belongs to the old rows.
  useWhenChanged([key, version, enabled], () => {
    setLoading(enabled);
    setLoadingMore(false);
  });

  const { readStarted } = useQueryObserver(queryKey, {
    reread: () => setVersion((n) => n + 1),
    update: (fn: Updater<unknown>) => {
      const now = held.current;
      if (reading.current || !now) return false;
      const next = (fn as Updater<FeedData<T>>)(now, queryKey);
      if (next === STALE) return false;
      if (next !== now) {
        hold(next);
        logQuery(() => `${key} updated in place → ${next.rows.length} rows${next.hasMore ? ' and more' : ''}`);
      }
      return true;
    },
  });

  const read = (request: FeedPageRequest, mine: number) => {
    const started = Date.now();
    return fetchRef.current(request).then((answer) => {
      logQuery(() => `${key} ${request.offset}+${request.limit} ${Date.now() - started}ms${generation.current === mine ? '' : ' (dropped: superseded)'} → ${answer.items.length} rows`);
      return answer;
    });
  };

  useEffect(() => {
    if (!enabled) return;
    const mine = ++generation.current;
    const controller = new AbortController();
    readStarted();
    reading.current = true;
    // The same feed read again keeps every row held in view; a new feed starts at its first page.
    const limit = readKey.current === key ? Math.max(pageSize, held.current?.rows.length ?? 0) : pageSize;
    readKey.current = key;
    read({ offset: 0, limit, signal: controller.signal }, mine)
      .then((first) => {
        if (generation.current === mine) hold({ rows: first.items, hasMore: first.hasMore });
      })
      .catch((error: unknown) => {
        if (generation.current === mine) console.warn(`[query] ${key} failed`, error);
      })
      .finally(() => {
        if (generation.current !== mine) return;
        reading.current = false;
        setLoading(false);
      });
    return () => {
      generation.current += 1;
      reading.current = false;
      controller.abort();
      moreController.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, enabled]);

  const loadMore = () => {
    // `onEndReached` fires more than once for the same end; these guards stop the same page being read twice.
    if (!enabled || loading || loadingMore || !hasMore || !held.current) return;
    const mine = generation.current;
    const controller = new AbortController();
    moreController.current = controller;
    reading.current = true;
    setLoadingMore(true);
    read({ offset: held.current.rows.length, limit: pageSize, signal: controller.signal }, mine)
      .then((next) => {
        if (generation.current !== mine) return;
        hold({ rows: [...(held.current?.rows ?? []), ...next.items], hasMore: next.hasMore });
      })
      .catch((error: unknown) => {
        if (generation.current === mine) console.warn(`[query] ${key} failed`, error);
      })
      .finally(() => {
        if (generation.current !== mine) return;
        reading.current = false;
        setLoadingMore(false);
      });
  };

  return { rows, hasMore, exhausted: !hasMore, loading, loadingMore, loadMore, refetch: () => setVersion((n) => n + 1) };
}

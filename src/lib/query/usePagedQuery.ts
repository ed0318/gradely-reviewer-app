import { useEffect, useRef, useState } from 'react';
import { describeQueryKey } from './describeQueryKey';
import { STALE, type FeedData, type QueryKey, type Updater } from './queryKeys';
import { logQuery, warnQueryFailed } from './queryLog';
import { useQueryObserver } from './useQueryObserver';
import type { FailureKind } from './queryTypes';
import { useWhenChanged } from './useWhenChanged';
import { monotonicNow } from '@/lib/serverClock';

export type FeedPage<T> = { items: T[]; hasMore: boolean };
export type FeedPageRequest = { offset: number; limit: number; signal: AbortSignal };

/**
 * A list read a page at a time: the first `pageSize` rows, then `pageSize` more
 * each time the list nears its end. A different key (search, filter, page
 * size) is a different feed and starts from the top. A re-read of the same
 * feed (an invalidation, once the screen is in front; `refetch`) reads rows 0
 * up to however many are held in one call, so the scroll position survives.
 * A `loadMore` still out when a re-read starts belongs to the old rows and is dropped.
 *
 * What a screen shows:
 * - The skeleton only when `loading && rows.length === 0`. A re-read behind rows already held (`loading` is true
 *   then too) keeps the rows up.
 * - A failed read keeps the rows held and sets `lastFailure` (`error` is the message for a refusal, null offline).
 *   Failure fields are cleared the moment a read starts, so show them when `!loading && lastFailure !== null`.
 *   `retry` reads again. The empty state is `!loading && lastFailure === null && rows.length === 0`:
 *   a failed first read is not an empty list.
 * - After a failed `loadMore`, `loadMore` does nothing until `retry`, so a list at its end cannot loop on a dead connection.
 */
export function usePagedQuery<T>(opts: {
  queryKey: QueryKey;
  pageSize: number;
  fetchPage: (request: FeedPageRequest) => Promise<FeedPage<T>>;
  enabled?: boolean;
  /** Sorts a failure. Default: every failure is an `error`. A `cancelled` one is ignored. */
  classifyFailure?: (error: unknown) => FailureKind;
}) {
  const { queryKey, pageSize, fetchPage, enabled = true, classifyFailure } = opts;
  const key = JSON.stringify(queryKey);
  const [rows, setRows] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailure, setLastFailure] = useState<'offline' | 'error' | null>(null);
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const reading = useRef(false);
  const readKey = useRef<string | null>(null);
  const moreController = useRef<AbortController | null>(null);
  const failureRef = useRef<'offline' | 'error' | null>(null);
  const fetchRef = useRef(fetchPage);
  const classifyRef = useRef(classifyFailure);
  useEffect(() => {
    fetchRef.current = fetchPage;
    classifyRef.current = classifyFailure;
  });
  /** The rows on screen, set with them, for updates and the next page's offset. */
  const held = useRef<FeedData<T> | null>(null);
  const hold = (next: FeedData<T>) => {
    held.current = next;
    setRows(next.rows);
    setHasMore(next.hasMore);
  };

  // A feed is loading from the render that asks for it; a "more" still out belongs to the old rows; the last failure is over.
  useWhenChanged([key, version, enabled], () => {
    setLoading(enabled);
    setLoadingMore(false);
    setError(null);
    setLastFailure(null);
  });

  const fail = (failure: unknown) => {
    const kind = classifyRef.current?.(failure) ?? 'error';
    if (kind === 'cancelled') return;
    failureRef.current = kind;
    setLastFailure(kind);
    if (kind === 'error') {
      warnQueryFailed(() => describeQueryKey(queryKey), failure);
      setError(failure instanceof Error ? failure.message : 'Something went wrong.');
    }
  };

  const { readStarted } = useQueryObserver(queryKey, {
    reread: () => setVersion((n) => n + 1),
    update: (fn: Updater<unknown>) => {
      const now = held.current;
      if (reading.current || !now) return false;
      const next = (fn as Updater<FeedData<T>>)(now, queryKey);
      if (next === STALE) return false;
      if (next !== now) {
        hold(next);
        logQuery(() => `${describeQueryKey(queryKey)} updated in place → ${next.rows.length} rows${next.hasMore ? ' and more' : ''}`);
      }
      return true;
    },
  });

  const read = (request: FeedPageRequest, mine: number) => {
    const started = monotonicNow();
    return fetchRef.current(request).then((answer) => {
      logQuery(() => `${describeQueryKey(queryKey)} ${request.offset}+${request.limit} ${monotonicNow() - started}ms${generation.current === mine ? '' : ' (dropped: superseded)'} → ${answer.items.length} rows`);
      return answer;
    });
  };

  useEffect(() => {
    if (!enabled) return;
    const mine = ++generation.current;
    const controller = new AbortController();
    readStarted();
    reading.current = true;
    failureRef.current = null;
    // The same feed read again keeps every row held in view; a new feed starts at its first page.
    const limit = readKey.current === key ? Math.max(pageSize, held.current?.rows.length ?? 0) : pageSize;
    readKey.current = key;
    read({ offset: 0, limit, signal: controller.signal }, mine)
      .then((first) => {
        if (generation.current === mine) hold({ rows: first.items, hasMore: first.hasMore });
      })
      .catch((failure: unknown) => {
        if (generation.current === mine) fail(failure);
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
    // `onEndReached` can fire twice in one tick, before a render shows `loadingMore`: the ref is set at once, state is not.
    // `loading` also covers the render that asked for a new feed, before its effect has started the read.
    const feed = held.current;
    if (!enabled || reading.current || loading || !feed?.hasMore || failureRef.current !== null) return;
    const mine = generation.current;
    const controller = new AbortController();
    moreController.current = controller;
    reading.current = true;
    setLoadingMore(true);
    read({ offset: feed.rows.length, limit: pageSize, signal: controller.signal }, mine)
      .then((next) => {
        if (generation.current !== mine) return;
        hold({ rows: [...(held.current?.rows ?? []), ...next.items], hasMore: next.hasMore });
      })
      .catch((failure: unknown) => {
        if (generation.current === mine) fail(failure);
      })
      .finally(() => {
        if (generation.current !== mine) return;
        reading.current = false;
        setLoadingMore(false);
      });
  };

  const refetch = () => setVersion((n) => n + 1);
  return { rows, hasMore, exhausted: !hasMore, loading, loadingMore, error, lastFailure, loadMore, refetch, retry: refetch };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { describe } from './describeQueryAnswer';
import { describeQueryKey } from './describeQueryKey';
import { STALE, type Updater } from './queryKeys';
import { logQuery, warnQueryFailed } from './queryLog';
import { useQueryObserver } from './useQueryObserver';
import type { LocalQuery, LocalQueryOptions } from './queryTypes';
import { useWhenChanged } from './useWhenChanged';
import { monotonicNow, serverNow } from '@/lib/serverClock';

/**
 * One screen read, keyed the way TanStack Query keys them: `['topics', 'list', { pageSize }]`.
 * It reads on mount and when the key changes, drops late answers, and is read
 * again only by an invalidation (at once when on screen, else when it is back
 * in front), `refetch`, or its `rereadOnFocus` rule. Ported from gradely-app's
 * `useLocalQuery`; the signal, the focus rule and the offline options are the reviewer's.
 */
export function useLocalQuery<T>(opts: LocalQueryOptions<T>): LocalQuery<T> {
  const { queryKey, queryFn, enabled = true, rereadOnFocus = 'never', focusGated } = opts;
  const key = JSON.stringify(queryKey);
  const [data, setData] = useState<T | undefined>(opts.initialData);
  const [isFetching, setFetching] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [lastFailure, setLastFailure] = useState<'offline' | 'error' | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  /** Bumped to read again: an invalidation on screen, or `refetch`. */
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const reading = useRef(false);
  // What the screen holds, set with every `setData` so two updates in one tick build on each other.
  const dataRef = useRef(data);
  const failureRef = useRef(lastFailure);
  const optionsRef = useRef(opts);
  useEffect(() => {
    optionsRef.current = opts;
  });

  // A read is out from the render that asks for one, not from the commit after.
  useWhenChanged([key, version, enabled], () => setFetching(enabled));

  const { readStarted, markStale } = useQueryObserver(queryKey, {
    reread: () => setVersion((n) => n + 1),
    update: (fn: Updater<unknown>) => {
      if (reading.current || dataRef.current === undefined) return false;
      const next = fn(dataRef.current, queryKey);
      if (next === STALE) return false;
      if (next !== dataRef.current) {
        dataRef.current = next as T;
        setData(next as T);
        logQuery(() => `${describeQueryKey(queryKey)} updated in place → ${describe(next)}`);
      }
      return true;
    },
    rereadOnFocusReturn: () => {
      // A read still out already answers what the screen shows; reading again would abort it.
      if (!enabled || rereadOnFocus === 'never' || reading.current) return false;
      return rereadOnFocus === 'always' || rereadOnFocus({ data, updatedAt, lastFailure, now: serverNow() });
    },
  }, focusGated);

  useEffect(() => {
    if (!enabled) return;
    const mine = ++generation.current;
    const controller = new AbortController();
    readStarted();
    reading.current = true;
    const started = monotonicNow();
    const live = () => generation.current === mine;
    queryFn(controller.signal)
      .then((next) => {
        logQuery(() => `${describeQueryKey(queryKey)} ${monotonicNow() - started}ms${live() ? '' : ' (dropped: superseded)'} → ${describe(next)}`);
        if (!live()) return;
        dataRef.current = next;
        failureRef.current = null;
        setData(next);
        setUpdatedAt(serverNow());
        setError(null);
        setLastFailure(null);
        optionsRef.current.onAnswer?.(true);
      })
      .catch((failure: unknown) => {
        if (!live()) return;
        const kind = optionsRef.current.classifyFailure?.(failure) ?? 'error';
        if (kind === 'cancelled') return;
        failureRef.current = kind;
        setLastFailure(kind);
        if (kind === 'offline') {
          setError(null);
          const kept = dataRef.current === undefined ? optionsRef.current.keptCopy?.() : undefined;
          if (kept !== undefined) {
            dataRef.current = kept;
            setData(kept);
          }
        } else {
          warnQueryFailed(() => describeQueryKey(queryKey), failure);
          setError(failure instanceof Error ? failure.message : 'Something went wrong.');
        }
        optionsRef.current.onAnswer?.(false);
      })
      .finally(() => {
        if (!live()) return;
        reading.current = false;
        setFetching(false);
      });
    return () => {
      generation.current += 1;
      reading.current = false;
      controller.abort();
    };
    // `queryFn` is a fresh closure every render; what it reads is in the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, enabled]);

  // The first answered request after an unreachable one: a read that ended offline and has none out reads once more.
  const { subscribeToReconnect } = opts;
  useEffect(
    () =>
      subscribeToReconnect?.(() => {
        if (failureRef.current !== 'offline' || reading.current) return;
        logQuery(() => `${describeQueryKey(optionsRef.current.queryKey)} was offline, the connection is back`);
        markStale();
      }),
    [subscribeToReconnect, markStale, key],
  );

  const refetch = useCallback(() => setVersion((n) => n + 1), []);
  return {
    data,
    isLoading: data === undefined && error === null && lastFailure === null,
    isFetching,
    error,
    isOffline: lastFailure === 'offline',
    lastFailure,
    updatedAt,
    refetch,
  };
}

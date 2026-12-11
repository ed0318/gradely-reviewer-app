import { useCallback, useEffect, useRef } from 'react';
import { useIsFocused } from 'expo-router';
import { keyStartsWith, type QueryKey, type QueryPrefix, type Updater } from './queryKeys';
import { logQuery } from './queryLog';

/**
 * Ported from gradely-app's `query.ts`. Every query a mounted screen holds
 * registers here. Invalidating or updating walks the set and touches only the
 * queries whose key matches, so a save wakes the screens showing what it
 * changed and leaves every other one alone, not even a render.
 */
type Observer = {
  key: () => QueryKey;
  /** Read again now when on screen, else once it is. */
  stale: () => void;
  /** Applies `fn` to the data held. False when there is nothing safe to apply it to: nothing read yet, or a read is out. */
  update: (fn: Updater<unknown>) => boolean;
};

const observers = new Set<Observer>();

const prefixName = (prefix: QueryPrefix) =>
  typeof prefix === 'string' ? prefix : prefix.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join('/');

function markStale(matches: (key: QueryKey) => boolean): number {
  let count = 0;
  for (const observer of observers) {
    if (!matches(observer.key())) continue;
    observer.stale();
    count += 1;
  }
  return count;
}

/** Marks queries stale. With no prefix, every query. Screens in front re-read at once; the rest wait until they are in front again. */
export function invalidateQueries(...prefixes: QueryPrefix[]): void {
  const count = markStale((key) => prefixes.length === 0 || prefixes.some((prefix) => keyStartsWith(key, prefix)));
  logQuery(() => `invalidated ${prefixes.length === 0 ? 'all queries' : prefixes.map((p) => `'${prefixName(p)}'`).join(', ')} (${count} held)`);
}

/** Invalidates `prefixes`, leaving out the queries under `except`: the ones the save already brought up to date with `updateQueryData`. */
export function invalidateQueriesExcept(except: readonly QueryPrefix[], prefixes: readonly QueryPrefix[]): void {
  if (prefixes.length === 0) return;
  const count = markStale((key) => prefixes.some((p) => keyStartsWith(key, p)) && !except.some((p) => keyStartsWith(key, p)));
  logQuery(() => {
    const kept = except.length > 0 ? `, not ${except.map((p) => `'${prefixName(p)}'`).join(', ')}` : '';
    return `invalidated ${prefixes.map((p) => `'${prefixName(p)}'`).join(', ')}${kept} (${count} held)`;
  });
}

/**
 * Puts a save's result straight into the queries under `prefix` that screens
 * hold, instead of reading them again. Each held query is handed to `fn`:
 * a new value replaces what the screen shows and nothing is read; the same
 * value means the save did not touch it; `STALE`, or a query not yet read or
 * with a read still out, is marked stale and read again. Queries no screen
 * holds are not kept anywhere: the next screen to ask reads the source.
 */
export function updateQueryData<T>(prefix: QueryPrefix, fn: Updater<T>): void {
  for (const observer of observers) {
    if (!keyStartsWith(observer.key(), prefix)) continue;
    if (!observer.update(fn as Updater<unknown>)) observer.stale();
  }
}

type ObserverCallbacks = {
  reread: () => void;
  update: (fn: Updater<unknown>) => boolean;
  /** Asked when the screen comes back to the front with no stale mark: true reads again. Not asked on the first focus. */
  rereadOnFocusReturn?: () => boolean;
};

/**
 * Registers a hook's query for invalidation and updates, and holds a stale
 * mark while the screen is behind another. `readStarted` is called as a read
 * starts: that read answers any stale mark held. `markStale` is the same
 * action an invalidation takes, for hooks with their own triggers (reconnect).
 */
export function useQueryObserver(queryKey: QueryKey, callbacks: ObserverCallbacks) {
  const focused = useIsFocused();
  // The latest of each, for the observer's callbacks, which run from a save and never during a render.
  const latest = useRef({ focused, queryKey, ...callbacks });
  useEffect(() => {
    latest.current = { focused, queryKey, ...callbacks };
  });
  const pending = useRef(false);
  const hasBeenFocused = useRef(false);

  const markStale = useCallback(() => {
    if (latest.current.focused) return latest.current.reread();
    if (!pending.current) logQuery(() => `${JSON.stringify(latest.current.queryKey)} is stale, re-reads when it is on screen again`);
    pending.current = true;
  }, []);

  useEffect(() => {
    const observer: Observer = { key: () => latest.current.queryKey, stale: markStale, update: (fn) => latest.current.update(fn) };
    observers.add(observer);
    return () => {
      observers.delete(observer);
    };
  }, [markStale]);

  useEffect(() => {
    if (!focused) return;
    // The first focus is the mount read; only coming back to the front is judged.
    const isReturn = hasBeenFocused.current;
    hasBeenFocused.current = true;
    if (pending.current || (isReturn && callbacks.rereadOnFocusReturn?.())) callbacks.reread();
    // Only coming back into focus decides this; the callbacks are new every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  const readStarted = useCallback(() => {
    pending.current = false;
  }, []);
  return { readStarted, markStale };
}

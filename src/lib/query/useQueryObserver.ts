import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { describeQueryKey } from './describeQueryKey';
import { observers, type Observer } from './queryInvalidation';
import type { QueryKey, Updater } from './queryKeys';
import { logQuery } from './queryLog';

type ObserverCallbacks = {
  reread: () => void;
  update: (fn: Updater<unknown>) => boolean;
  /** Asked when the screen comes back to the front with no stale mark: true reads again. Not asked on the first focus. */
  rereadOnFocusReturn?: () => boolean;
};

/** The focus of a screen that has none to follow, such as the root-layout overlay: always in front. */
const alwaysFocused = () => true;

/**
 * Registers a hook's query for invalidation and updates, and holds a stale
 * mark while the screen is behind another. `readStarted` is called as a read
 * starts: that read answers any stale mark held. `markStale` is the same
 * action an invalidation takes, for hooks with their own triggers (reconnect).
 *
 * `focusGated` (default true) follows the route's focus. `false` is for a hook
 * mounted outside any route screen (the root-layout overlay), which has no
 * navigation focus to read: it counts as always in front and `useIsFocused` is
 * never called. The choice is made once, on the first render, so the same
 * hooks run on every render of a call site.
 */
export function useQueryObserver(queryKey: QueryKey, callbacks: ObserverCallbacks, focusGated = true) {
  const [useFocus] = useState(() => (focusGated ? useIsFocused : alwaysFocused));
  const focused = useFocus();
  // The latest of each, for the observer's callbacks, which run from a save and never during a render.
  const latest = useRef({ focused, queryKey, ...callbacks });
  useEffect(() => {
    latest.current = { focused, queryKey, ...callbacks };
  });
  const pending = useRef(false);
  const hasBeenFocused = useRef(false);

  const markStale = useCallback(() => {
    if (latest.current.focused) return latest.current.reread();
    if (!pending.current) logQuery(() => `${describeQueryKey(latest.current.queryKey)} is stale, re-reads when it is on screen again`);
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

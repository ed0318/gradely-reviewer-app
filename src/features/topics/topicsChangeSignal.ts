import { useSyncExternalStore } from 'react';
import { invalidateQueriesExcept } from '@/lib/query/queryInvalidation';
import type { QueryPrefix } from '@/lib/query/queryKeys';

/**
 * What a change to topics or their questions can leave stale: the topic lists and headers, every question
 * query, and the tour's Done ticks (the tour counts topics and questions).
 */
export const TOPICS_SIGNAL_ROOTS: readonly QueryPrefix[] = ['topics', 'questions', ['local', 'summary']];

/** An open question editor keeps its draft, so its read is never marked stale by this signal. */
const KEPT_BY_TOPICS_SIGNAL: readonly QueryPrefix[] = [['questions', 'detail']];

/**
 * "Topics or their questions changed somewhere else." Every held query under `TOPICS_SIGNAL_ROOTS` is marked
 * stale: a screen in front reads again, a screen behind reads once it is in front. Nothing carries the change
 * itself: a save updates its own screens in place, and this is for a change they cannot see (a blank question
 * swept away, an import, a restore). The version tick is for the dev seeds in `src/db/dev`, which still listen.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceTopicsChanged(): void {
  version += 1;
  invalidateQueriesExcept(KEPT_BY_TOPICS_SIGNAL, TOPICS_SIGNAL_ROOTS);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For the dev seeds only: no feature hook reads through this any more. */
export function useTopicsChangeVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

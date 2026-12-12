import { useSyncExternalStore } from 'react';
import { invalidateQueriesExcept } from '@/lib/query/queryInvalidation';
import type { QueryPrefix } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** What an exam change marks stale: the exam lists, Home, Progress, the topic screens that count exams, and the tour's ticks. */
export const EXAMS_SIGNAL_ROOTS: readonly QueryPrefix[] = [
  QUERY_ROOTS.exams,
  QUERY_ROOTS.progress,
  [QUERY_ROOTS.topics, 'summary'],
  [QUERY_ROOTS.topics, 'examChoice'],
  [QUERY_ROOTS.local, 'summary'],
];

/**
 * Take and Results are never read again by the signal: their own saves (start, submit, essay marks) announce it, and
 * a second read would send Take to Results twice or flip a fresh essay mark back. They read once, when they open.
 */
const OPEN_SCREEN_KEYS: readonly QueryPrefix[] = [
  [QUERY_ROOTS.exams, 'attempt'],
  [QUERY_ROOTS.exams, 'results'],
];

/**
 * "Exams or attempts changed somewhere else." Marks the queries under `EXAMS_SIGNAL_ROOTS` stale: a screen in front
 * reads again at once, a screen behind when it is back in front. Nothing carries the change itself: a save that
 * updates a screen in place passes that key as `updatedInPlace`, so the screen is not read again behind its own
 * update. The version tick stays for the screens not yet on queries and the dev seeds.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceExamsChanged(updatedInPlace: readonly QueryPrefix[] = []): void {
  version += 1;
  for (const listener of listeners) listener();
  invalidateQueriesExcept([...OPEN_SCREEN_KEYS, ...updatedInPlace], EXAMS_SIGNAL_ROOTS);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useExamsChangeVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

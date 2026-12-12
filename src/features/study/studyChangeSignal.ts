import { useSyncExternalStore } from 'react';
import { invalidateQueries } from '@/lib/query/queryInvalidation';

/** The query roots this signal marks stale: Home's study numbers and Settings' study goals (`['study', ...]`). */
export const STUDY_SIGNAL_ROOTS = ['study'] as const;

/**
 * "Study settings, today's count or flashcard marks changed." The study queries
 * are marked stale (read at once on screen, else when back in front), so Home
 * and Settings stay in step without sharing state. The version tick is kept
 * for listeners outside React; no feature hook reads it. Nothing carries the
 * change itself.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceStudyChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
  invalidateQueries(...STUDY_SIGNAL_ROOTS);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStudyChangeVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

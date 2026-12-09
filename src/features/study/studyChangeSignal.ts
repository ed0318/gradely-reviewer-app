import { useSyncExternalStore } from 'react';

/**
 * "Study settings, today's count or flashcard marks changed." Home and
 * Settings re-read when this ticks, so they stay in step without sharing
 * state. Nothing carries the change itself.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceStudyChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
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

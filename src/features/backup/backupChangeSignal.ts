import { useSyncExternalStore } from 'react';

/**
 * "The phone's backups or the cloud link changed." The Backup screen re-reads
 * when this ticks: a backup written, a file uploaded, Drive connected, a restore
 * done. Nothing carries the change itself.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceBackupsChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBackupsChangeVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

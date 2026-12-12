import { useSyncExternalStore } from 'react';
import { invalidateQueries } from '@/lib/query/queryInvalidation';
import type { QueryPrefix } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** What a change to the backups marks stale: the Backup screen's cloud card and file list, and the automatic backup setting (its last-run time). */
export const BACKUPS_SIGNAL_ROOTS: readonly QueryPrefix[] = [QUERY_ROOTS.backup, [QUERY_ROOTS.settings, 'backup']];

/**
 * "The phone's backups or the cloud link changed." The Backup screen's queries are marked stale: a screen in front
 * reads again, a screen behind reads once it is in front. A backup written, a file uploaded, Drive connected and
 * a restore done all announce it. Nothing carries the change itself. The version tick is read by `queries.ts` (to
 * keep a folder listing from being shared across a change) and by `useBackupsChangeVersion`.
 */
let version = 0;
const listeners = new Set<() => void>();

export function announceBackupsChanged(): void {
  version += 1;
  invalidateQueries(...BACKUPS_SIGNAL_ROOTS);
  for (const listener of listeners) listener();
}

/** How many times the backups changed since the app opened. A folder listing started before a change must not be shared with a read made after it. */
export const getBackupsChangeVersion = (): number => version;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBackupsChangeVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

import { describeQueryKey } from './describeQueryKey';
import { keyStartsWith, type QueryKey, type QueryPrefix, type Updater } from './queryKeys';
import { logQuery } from './queryLog';

/**
 * Ported from gradely-app's `query.ts`. Every query a mounted screen holds
 * registers here (see `useQueryObserver`). This file imports no React and no
 * navigation, so a save action or a change signal can import it and a test can
 * load it on Node. Invalidating or updating walks the set and touches only the
 * queries whose key matches, so a save wakes the screens showing what it
 * changed and leaves every other one alone, not even a render.
 */
export type Observer = {
  key: () => QueryKey;
  /** Read again now when on screen, else once it is. */
  stale: () => void;
  /** Applies `fn` to the data held. False when there is nothing safe to apply it to: nothing read yet, or a read is out. */
  update: (fn: Updater<unknown>) => boolean;
};

export const observers = new Set<Observer>();

const prefixName = (prefix: QueryPrefix) =>
  typeof prefix === 'string' ? prefix : prefix.map((part) => (typeof part === 'string' ? part : describeQueryKey(part))).join('/');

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

/**
 * `updateQueryData` for a save that is still being written. A query that takes the update shows it at once, as
 * before. A query that refuses it (a read is out, or nothing is held yet) is read again only once `written` has
 * settled, success or failure: read sooner, it could answer with the value from before the write and show it as current.
 */
export function updateQueryDataThenRereadAfter<T>(prefix: QueryPrefix, fn: Updater<T>, written: Promise<unknown>): void {
  for (const observer of observers) {
    if (!keyStartsWith(observer.key(), prefix)) continue;
    if (observer.update(fn as Updater<unknown>)) continue;
    void written.then(
      () => observer.stale(),
      () => observer.stale(),
    );
  }
}

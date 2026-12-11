/**
 * Query keys and the values updaters trade in, apart from the hooks so the
 * updaters can be tested without React. Ported from gradely-app's `queryKeys.ts`.
 */

export type QueryKey = readonly [string, ...unknown[]];

/** A key's first part ('topics'), or its first few (`['exams', 'detail']`): every key that starts that way. */
export type QueryPrefix = string | readonly [string, ...unknown[]];

const samePart = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function keyStartsWith(key: QueryKey, prefix: QueryPrefix): boolean {
  if (typeof prefix === 'string') return key[0] === prefix;
  return prefix.length <= key.length && prefix.every((part, i) => samePart(part, key[i]));
}

/**
 * What an updater returns when it cannot tell what the screen should now show
 * (a filtered list, a page whose order the save may have changed). The query
 * is then marked stale and read again, as an invalidation would.
 */
export const STALE: unique symbol = Symbol('stale');

/** Given what a query holds and its key, what it should hold now; the same value when the save did not touch it. */
export type Updater<T> = (data: T, key: QueryKey) => T | typeof STALE;

/**
 * What a feed holds, as `updateQueryData` hands it over: the rows read so far
 * and whether more follow. gradely-app's feed holds `total` instead; the
 * reviewer's repositories page with `LIMIT/OFFSET` and have no count, so a full
 * page means "maybe more". Updaters port with a one-line change.
 */
export type FeedData<T> = { rows: T[]; hasMore: boolean };

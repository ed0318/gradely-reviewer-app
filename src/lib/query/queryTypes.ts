import type { QueryKey } from './queryKeys';

/** How a read that failed ended: no answer came (`offline`), the caller aborted it (`cancelled`), or the source refused (`error`). */
export type FailureKind = 'offline' | 'cancelled' | 'error';

/** What a query holds when its screen comes back to the front. `lastFailure` is how the last read ended, null after a good one. */
export type HeldQuery<T> = { data: T | undefined; updatedAt: number | null; lastFailure: 'offline' | 'error' | null; now: number };

/**
 * When a screen that comes back to the front reads again, with nothing marked stale:
 * `never` (the default) leaves it to invalidations, `always` is for answers that
 * depend on the clock or on state outside the app, and a function decides from what is held.
 */
export type FocusRule<T> = 'never' | 'always' | ((held: HeldQuery<T>) => boolean);

export type LocalQuery<T> = {
  /** Undefined until the first answer. A re-read keeps the last one up until the new one lands. */
  data: T | undefined;
  /** No answer yet and no failure to show. */
  isLoading: boolean;
  /** A read is out, including a re-read behind data already shown. */
  isFetching: boolean;
  /** The message to show when the read failed with a refusal. Null when it failed offline. */
  error: string | null;
  /** The last read got no answer; whatever is held is kept. */
  isOffline: boolean;
  lastFailure: 'offline' | 'error' | null;
  /** When the held data last came from a read (epoch ms). */
  updatedAt: number | null;
  refetch: () => void;
};

export type LocalQueryOptions<T> = {
  queryKey: QueryKey;
  /** The signal is aborted on a key change, a re-read and unmount; a late answer is dropped. A SQLite read cannot be stopped, so there it only stops the answer being used. */
  queryFn: (signal: AbortSignal) => Promise<T>;
  /** False holds the query back entirely: for data only a closed sheet or modal would show. */
  enabled?: boolean;
  rereadOnFocus?: FocusRule<T>;
  /**
   * Default true: an invalidation while the screen is behind another waits until it is in front. `false` counts the
   * hook as always in front, for one mounted outside any route screen (the root-layout tour overlay). Read on the first render only.
   */
  focusGated?: boolean;
  /** Shown before the first answer, so a screen with something already in hand does not flash a loading state. */
  initialData?: () => T | undefined;
  /** Sorts a failure. Default: every failure is an `error`. */
  classifyFailure?: (error: unknown) => FailureKind;
  /** What to show when the first read fails offline and nothing is held. */
  keptCopy?: () => T | undefined;
  /** Called with each answer that is not dropped: true for data, false for a failure. */
  onAnswer?: (didSucceed: boolean) => void;
  /** Given a listener, returns the way to stop. A read that failed offline is marked stale when it fires. */
  subscribeToReconnect?: (listener: () => void) => () => void;
};

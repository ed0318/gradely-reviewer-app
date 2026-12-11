import { subscribeToReconnect } from '@/api/connectivity';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { useLocalQuery } from './useLocalQuery';
import type { FailureKind, LocalQuery, LocalQueryOptions } from './queryTypes';

/** An aborted request is cancelled, no answer is offline, anything else (the server's refusal, a bug) is an error. */
export function classifyServerFailure(error: unknown): FailureKind {
  if (isRequestCancelled(error)) return 'cancelled';
  return isOfflineError(error) ? 'offline' : 'error';
}

type ServerQueryOptions<T> = Omit<LocalQueryOptions<T>, 'classifyFailure' | 'subscribeToReconnect'>;

/**
 * `useLocalQuery` for reads that go to the API. A read that gets no answer
 * keeps what the query holds (or `keptCopy` when it holds nothing) and sets
 * `isOffline` with no `error`; a cancelled read does nothing; the server's
 * refusal sets `error`. It never blanks held data and never ends the session
 * (only the client's own 401 path does). No timers, no retry loop: when the
 * client's next request is answered after an unreachable one, a read that
 * ended offline reads once more (at once on screen, else when back in front).
 */
export function useServerQuery<T>(opts: ServerQueryOptions<T>): LocalQuery<T> {
  return useLocalQuery({ ...opts, classifyFailure: classifyServerFailure, subscribeToReconnect });
}

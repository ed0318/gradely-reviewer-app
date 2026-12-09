import { requestResult } from './client';
import { OfflineError, RequestCancelledError } from './errors';

/** Short on purpose: this only asks whether anything answers, before a charge that waits for a real answer. */
const PROBE_TIMEOUT_MS = 10_000;

/**
 * Whether the reviewer server can be reached right now: one light public GET
 * (the app-version list). False only when no answer came (`OfflineError`, which
 * the dev offline switch also produces) or the caller aborted. Any answer at all,
 * even an error from the server, means it is reachable.
 */
export async function canReachServer(signal?: AbortSignal): Promise<boolean> {
  try {
    await requestResult('/app/version', { isPublic: true, signal, timeoutMs: PROBE_TIMEOUT_MS });
    return true;
  } catch (error) {
    if (error instanceof OfflineError || error instanceof RequestCancelledError) return false;
    return true;
  }
}

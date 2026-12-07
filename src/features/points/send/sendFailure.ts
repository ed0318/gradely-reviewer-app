import { ApiError, OfflineError } from '@/api/errors';

/**
 * Why a preview or a send did not work, in the app's own terms. The screen
 * decides what each means for the step it is on (`sendPointsState.ts`).
 *
 * - `offline`: the connection failed outright. A preview sent nothing; a send in flight is
 *   treated as `unclear`, since a dropped connection cannot show the request never arrived.
 * - `unclear`: no answer in time; a send may have gone through.
 * - `server`: the server failed (5xx); a send may have gone through.
 */
export type SendFailure =
  | { kind: 'offline' }
  | { kind: 'unclear' }
  | { kind: 'server' }
  | { kind: 'not_found' }
  | { kind: 'self' }
  | { kind: 'over_sendable' }
  | { kind: 'limit' }
  | { kind: 'disabled' }
  | { kind: 'throttled' }
  | { kind: 'invalid_email' }
  | { kind: 'invalid_points' }
  | { kind: 'key_reused' };

/** Turns what a call threw into a `SendFailure`. Switches on the code, never the message. */
export function classifySendFailure(error: unknown): SendFailure {
  if (error instanceof OfflineError) return { kind: error.reason === 'timeout' ? 'unclear' : 'offline' };
  if (!(error instanceof ApiError)) return { kind: 'server' };
  switch (error.code) {
    case 'recipient_not_found':
      return { kind: 'not_found' };
    case 'cannot_send_to_self':
      return { kind: 'self' };
    case 'insufficient_sendable_points':
      return { kind: 'over_sendable' };
    case 'send_limit_reached':
      return { kind: 'limit' };
    case 'sending_disabled':
      return { kind: 'disabled' };
    case 'too_many_requests':
      return { kind: 'throttled' };
    case 'idempotency_key_reused':
      return { kind: 'key_reused' };
    case 'validation_failed':
      return { kind: error.fieldErrors?.points ? 'invalid_points' : 'invalid_email' };
    default:
      return { kind: 'server' };
  }
}

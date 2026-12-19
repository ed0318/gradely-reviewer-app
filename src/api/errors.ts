/**
 * The error codes the server sends (`App\Enums\ApiErrorCode` in reviewer-api).
 * A public contract: the app switches on these, never on the message.
 * `not_configured` is the app's own, for a build with no API address.
 */
export type ApiErrorCode =
  | 'validation_failed'
  | 'unauthenticated'
  | 'invalid_credentials'
  | 'forbidden'
  | 'not_found'
  | 'method_not_allowed'
  | 'email_taken'
  | 'email_unverified'
  | 'age_confirmation_required'
  | 'age_too_young'
  | 'guardian_agreement_required'
  | 'insufficient_points'
  | 'insufficient_sendable_points'
  | 'recipient_not_found'
  | 'cannot_send_to_self'
  | 'send_limit_reached'
  | 'sending_disabled'
  | 'ads_disabled'
  | 'window_cap'
  | 'idempotency_key_reused'
  | 'level_changed_elsewhere'
  | 'invalid_code'
  | 'code_expired'
  | 'social_sign_in_failed'
  | 'apple_sign_in_expired'
  | 'apple_web_unavailable'
  | 'too_many_requests'
  | 'identity_taken'
  | 'provider_already_linked'
  | 'link_proof_invalid'
  | 'move_expired'
  | 'store_unavailable'
  | 'service_unavailable'
  | 'server_error'
  | 'not_configured';

export const OFFLINE_MESSAGE = 'You appear to be offline. Check your connection and try again.';
export const SERVER_ERROR_MESSAGE = 'Something went wrong on our side. Please try again.';

/** Field name → messages, present only on `validation_failed`. */
export type FieldErrors = Record<string, string[]>;

/** The server answered and refused the request. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly fieldErrors: FieldErrors | null = null,
    /** From the `Retry-After` header on a 429, in whole seconds. Null when the server sent none. */
    readonly retryAfterSeconds: number | null = null,
    /** The error body's optional `data` object, as sent (snake_case): what goes with a code, such as a move offer. Null when none. */
    readonly data: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The request never reached the server, or no answer came back in time. */
export class OfflineError extends Error {
  /**
   * `timeout`: the request left and no answer came back in time, so the server may
   * have done the work. `unreachable`: the connection failed outright.
   */
  constructor(readonly reason: 'unreachable' | 'timeout' = 'unreachable') {
    super(OFFLINE_MESSAGE);
    this.name = 'OfflineError';
  }
}

/** The caller aborted the request (the screen unmounted). Not a failure to show anyone. */
export class RequestCancelledError extends Error {
  constructor() {
    super('The request was cancelled.');
    this.name = 'RequestCancelledError';
  }
}

export function isOfflineError(error: unknown): error is OfflineError {
  return error instanceof OfflineError;
}

export function isRequestCancelled(error: unknown): error is RequestCancelledError {
  return error instanceof RequestCancelledError;
}

export function hasApiErrorCode(error: unknown, code: ApiErrorCode): error is ApiError {
  return error instanceof ApiError && error.code === code;
}

/**
 * The store (Google Play, the App Store, or the dev dummy store) could not
 * take or start a purchase. The message is safe to show.
 */
export class StoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreError';
  }
}

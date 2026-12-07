import { ApiError, OfflineError } from '@/api/errors';

/**
 * The words for everything that can go wrong on the way through Apple's page.
 * A message never carries a code; the code only picks the message.
 */
export const APPLE_WEB_MESSAGES = {
  offline: 'Could not reach Gradely. Check your internet and try again.',
  expired: 'That Apple sign-in took too long. Try again.',
  failed: 'Apple sign-in did not finish. Try again, or use another way to sign in.',
  unavailable: 'Apple sign-in is not available right now. Use another way to sign in.',
  inactive: 'That account is no longer active.',
  throttle: 'Too many tries. Wait a minute, then try again.',
  server: 'Something went wrong on our side. Try again in a minute.',
} as const;

/** What the failure looked like, without the classes that carry it. */
export type AppleWebFailure = { offline?: boolean; status?: number; code?: string };

export function appleWebMessageFor({ offline, status, code }: AppleWebFailure): string {
  if (offline) return APPLE_WEB_MESSAGES.offline;
  if (code === 'apple_sign_in_expired') return APPLE_WEB_MESSAGES.expired;
  if (code === 'apple_web_unavailable') return APPLE_WEB_MESSAGES.unavailable;
  if (status === 403) return APPLE_WEB_MESSAGES.inactive;
  if (status === 429) return APPLE_WEB_MESSAGES.throttle;
  if (status !== undefined && status >= 500) return APPLE_WEB_MESSAGES.server;
  return APPLE_WEB_MESSAGES.failed;
}

/** Anything thrown by the API client, as a teacher-facing sentence. */
export function appleWebMessageForError(err: unknown): string {
  if (err instanceof OfflineError) return appleWebMessageFor({ offline: true });
  if (err instanceof ApiError) return appleWebMessageFor({ status: err.status, code: err.code });
  return APPLE_WEB_MESSAGES.failed;
}

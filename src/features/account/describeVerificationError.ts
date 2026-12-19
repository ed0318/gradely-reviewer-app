import { ApiError } from '@/api/errors';
import { describeAccountError } from './describeAccountError';
import { EMAIL_VERIFICATION_COPY } from './emailVerificationCopy';

/**
 * What the "Enter your code" screen says when a confirm or a resend fails. `too_many_requests` has two causes with
 * different advice (five wrong tries on a code, or too many codes asked for in an hour), and the server's message says
 * which, so it is shown as sent. Everything else is the account messages.
 */
export function describeVerificationError(error: unknown, offlineMessage: string): string | null {
  if (error instanceof ApiError && error.code === 'too_many_requests') return error.message || EMAIL_VERIFICATION_COPY.tooManyWrongTries;
  return describeAccountError(error, offlineMessage);
}

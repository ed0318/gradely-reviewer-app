import { ApiError, hasApiErrorCode } from '@/api/errors';
import type { PendingNativeSignIn } from '../socialSignIn';

/**
 * A sign-in the server will not turn into an account until the person has given a birth month and year it accepts.
 * `blocked` is a Google or Apple tap this phone refused as under 11 in the last 24 hours: the dialog opens on the
 * refusal, with no credential and nothing to send.
 */
export type PendingAgeSignIn = { provider: 'email' } | PendingNativeSignIn | { provider: 'appleWeb' } | { provider: 'blocked' };

/** What an answer says about the age the person gave: refused as too young, the tick is missing, or a field is wrong. */
export type AgeAnswer = 'too_young' | 'guardian_required' | 'field_invalid';

export function readAgeAnswer(error: unknown): AgeAnswer | null {
  if (hasApiErrorCode(error, 'age_too_young')) return 'too_young';
  if (hasApiErrorCode(error, 'guardian_agreement_required')) return 'guardian_required';
  const isFieldRefused = error instanceof ApiError && error.fieldErrors !== null && ('birth_month' in error.fieldErrors || 'birth_year' in error.fieldErrors);
  return isFieldRefused ? 'field_invalid' : null;
}

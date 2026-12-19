import { ApiError, isOfflineError, isRequestCancelled } from '@/api/errors';
import { EMAIL_VERIFICATION_COPY } from './emailVerificationCopy';

/** A sign-in would make an account, and the dialog that asks for the birth month and year could not open. */
export const AGE_NOT_GIVEN = 'Tell us your birth month and year to finish making your account.';
export const AGE_TOO_YOUNG = 'Gradely Reviewer is for ages 11 and up.';
export const GUARDIAN_AGREEMENT_REQUIRED = 'Ask your parent or guardian, then tick the box to go on.';
/** The server's level is not the one this phone had: it was changed from another phone. */
export const LEVEL_CHANGED_ELSEWHERE = 'Your level was updated. Check it and try again.';
const BIRTH_DATE_FALLBACK = 'Pick your birth month and year again.';
export const PLACE_REFUSED_IN_SETUP = 'That city could not be saved. Go back to step 1 and pick it again.';

/**
 * What to tell the person when an account action fails. Switches on the
 * server's code, never its message; falls back to the server's message, which
 * reviewer-api writes for the student. Null for a cancelled request: say nothing.
 */
export function describeAccountError(
  error: unknown,
  offlineMessage = 'You appear to be offline. Connect and try again.',
  placeRefusedMessage = PLACE_REFUSED_IN_SETUP,
): string | null {
  if (isRequestCancelled(error)) return null;
  if (isOfflineError(error)) return offlineMessage;
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'That email or password is not right.';
      case 'email_taken':
        // Two causes: an address in use, or one still waiting for its code. The second has its own advice, so the server's words are shown for it.
        return error.message.startsWith(EMAIL_VERIFICATION_COPY.waitingToBeConfirmedStart) ? error.message : EMAIL_VERIFICATION_COPY.emailTaken;
      case 'email_unverified':
        return EMAIL_VERIFICATION_COPY.emailUnverified;
      case 'invalid_code':
        return 'That code is not right. Check the email and try again.';
      case 'code_expired':
        return 'That code has expired. Ask for a new one.';
      case 'too_many_requests':
        return 'Too many tries. Please wait a minute and try again.';
      case 'social_sign_in_failed':
        return 'That sign-in did not go through. Try again, or use your email.';
      case 'age_confirmation_required':
        return AGE_NOT_GIVEN;
      case 'age_too_young':
        return AGE_TOO_YOUNG;
      case 'guardian_agreement_required':
        return GUARDIAN_AGREEMENT_REQUIRED;
      case 'level_changed_elsewhere':
        return LEVEL_CHANGED_ELSEWHERE;
      case 'not_configured':
        return 'No account server is connected to this build.';
      case 'validation_failed':
        if (hasPlaceError(error)) return placeRefusedMessage;
        if (hasFieldError(error, 'birth_month') || hasFieldError(error, 'birth_year')) return birthFieldError(error);
        return firstFieldError(error) ?? error.message;
      default:
        return error.message;
    }
  }
  return 'Something went wrong. Please try again.';
}

function hasFieldError(error: ApiError, field: string): boolean {
  return error.fieldErrors !== null && field in error.fieldErrors;
}

function birthFieldError(error: ApiError): string {
  const fields = error.fieldErrors ?? {};
  return fields.birth_month?.[0] ?? fields.birth_year?.[0] ?? BIRTH_DATE_FALLBACK;
}

function hasPlaceError(error: ApiError): boolean {
  return error.fieldErrors !== null && Object.keys(error.fieldErrors).some((field) => field === 'place' || field.startsWith('place.'));
}

function firstFieldError(error: ApiError): string | null {
  const messages = error.fieldErrors ? Object.values(error.fieldErrors)[0] : undefined;
  return messages?.[0] ?? null;
}

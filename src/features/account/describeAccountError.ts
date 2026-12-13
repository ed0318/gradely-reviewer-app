import { ApiError, isOfflineError, isRequestCancelled } from '@/api/errors';

/** The server refused the "I'm 16 or older" confirmation. */
export const AGE_NOT_CONFIRMED = 'We could not confirm your age. Tap the box and try again.';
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
        return 'An account already uses that email. Sign in instead.';
      case 'invalid_code':
        return 'That code is not right. Check the email and try again.';
      case 'code_expired':
        return 'That code has expired. Ask for a new one.';
      case 'too_many_requests':
        return 'Too many tries. Please wait a minute and try again.';
      case 'social_sign_in_failed':
        return 'That sign-in did not go through. Try again, or use your email.';
      case 'age_confirmation_required':
        return AGE_NOT_CONFIRMED;
      case 'not_configured':
        return 'No account server is connected to this build.';
      case 'validation_failed':
        if (hasPlaceError(error)) return placeRefusedMessage;
        if (hasFieldError(error, 'age_confirmed')) return AGE_NOT_CONFIRMED;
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

function hasPlaceError(error: ApiError): boolean {
  return error.fieldErrors !== null && Object.keys(error.fieldErrors).some((field) => field === 'place' || field.startsWith('place.'));
}

function firstFieldError(error: ApiError): string | null {
  const messages = error.fieldErrors ? Object.values(error.fieldErrors)[0] : undefined;
  return messages?.[0] ?? null;
}

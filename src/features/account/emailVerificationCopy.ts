/**
 * Every word on the "Enter your code" screen and the messages around it, in one place: the copywriter's table in
 * reviewer-email-verification.md (Copy). gradely-app's `verify-email.tsx` is the source of the screen's words.
 */
export const EMAIL_VERIFICATION_COPY = {
  title: 'Enter your code',
  subtitle: (email: string) => `We sent a 6-digit code to ${email}. Enter it here to finish setting up your account.`,
  spamNote: 'If it has not arrived, check your spam folder. A code lasts 15 minutes and can only be used once.',
  confirmLabel: 'Confirm',
  resendLabel: 'Send a new code',
  resendingLabel: 'Sending…',
  backToLogInLabel: 'Back to log in',
  backFromSignUpLabel: 'Create account',
  backFromLogInLabel: 'Log in',
  sentAgain: (email: string) => `Sent again to ${email}.`,
  confirmOffline: 'Confirming needs a connection. Connect and try again.',
  resendOffline: 'Sending a code needs a connection. Connect and try again.',
  /** The server's `email_unverified` (403): the log-in was refused and a code was sent. */
  emailUnverified: 'Confirm your email to continue. Check your inbox for your code.',
  /** Create account on an address already in use. */
  emailTaken: 'An account already uses that email. Log in instead.',
  /** Create account on an address waiting to be confirmed, with another password (AC3). The server's `email_taken` message starts this way and is shown as sent. */
  waitingToBeConfirmedStart: 'This email is waiting to be confirmed.',
  tooManyWrongTries: 'Too many wrong tries. Ask for a new code.',
} as const;

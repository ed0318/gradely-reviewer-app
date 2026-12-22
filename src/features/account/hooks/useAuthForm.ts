import { useState } from 'react';
import { isApiConfigured } from '@/api/config';
import { useAccount } from '@/state/AccountProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { createAccount, requestAppleSignIn, requestGoogleSignIn, signInWithEmail, type SignInResult } from '../actions';
import type { AuthMode } from '../components/AuthModeTabs';
import { useAppleWebSignIn } from '../appleWeb/useAppleWebSignIn';
import type { AppleWebResult } from '../appleWeb/appleWebSignIn';
import type { PendingVerification } from '../pendingVerification';
import { looksLikeEmail } from '../passwordRules';
import { isGoogleSignInConfigured } from '../socialSignIn';
import { useAuthFormFields } from './useAuthFormFields';
import { useIsAppleAvailable } from './useIsAppleAvailable';
import { useNativeSignIn } from './useNativeSignIn';
import { NOT_CONNECTED_MESSAGE, useSignInRunner, type FormError } from './useSignInRunner';

export type { SignInMethod } from './useSignInRunner';

/** Where the "Enter your code" screen is opened with: the address, and which tab it came from (for its back label). */
export type VerificationRoute = { email: string; mode: AuthMode };

/**
 * gradely-app's sign-in form: Log in and Create account on one screen, each tab keeping its own fields, and the Apple
 * and Google buttons under it. Nothing is asked before an account is made: the sign-up screen carries the 18+ line.
 */
export function useAuthForm(onNeedsVerification: (route: VerificationRoute) => void) {
  const { applySession } = useAccount();
  const [error, setError] = useState<FormError | null>(null);
  const isAppleAvailable = useIsAppleAvailable();
  const isMountedRef = useIsMountedRef();
  const { mode, setMode, isSignup, fields, hasValidFields, passwordRules, clearAll, carryEmailToLogIn, ...fieldSetters } = useAuthFormFields(() => setError(null));

  /** A sign-in that worked: the fields are emptied (a password left in one is readable by anyone who taps Show) and the navigator follows the new session. */
  const finishSignedIn = (result: SignInResult) => {
    if (isMountedRef.current) clearAll();
    applySession(result.session, result.user);
  };

  /** A code was mailed: the fields stay (Back returns to them) and the code screen opens. */
  const openCodeScreen = (pending: PendingVerification) => onNeedsVerification({ email: pending.email, mode });

  const { busyMethod, setBusyMethod, runSignIn } = useSignInRunner({ setError, onSignedIn: finishSignedIn, onNeedsVerification: openCodeScreen, typedEmail: fields.email });

  const appleWeb = useAppleWebSignIn({
    setBusy: (isBusy) => setBusyMethod(isBusy ? 'apple' : null),
    onResult: (result: AppleWebResult) => {
      if (result.kind === 'signedIn') finishSignedIn(result.signIn);
      else if (result.kind === 'failed') setError({ message: result.message });
    },
  });

  const runNative = useNativeSignIn(runSignIn);

  return {
    mode,
    switchMode: (next: AuthMode) => {
      setError(null);
      setMode(next);
    },
    isSignup,
    fields,
    ...fieldSetters,
    passwordRules,
    canSubmit: busyMethod === null && hasValidFields,
    busyMethod,
    error,
    /** Create account said the email has an account: carry it to Log in, without the password. */
    logInWithExistingEmail: () => {
      if (!error?.existingEmail) return;
      carryEmailToLogIn(error.existingEmail);
      setError(null);
    },
    submit: () => {
      if (busyMethod !== null || !hasValidFields) return;
      const { email, password } = fields;
      void runSignIn('email', () => (isSignup ? createAccount({ email, password }) : signInWithEmail(email, password)));
    },
    isAppleAvailable,
    signInWithAppleOnWeb: () => {
      if (!isApiConfigured) return setError({ message: NOT_CONNECTED_MESSAGE });
      setError(null);
      void appleWeb.signIn();
    },
    isAppleWebFinishing: appleWeb.finishing,
    isGoogleAvailable: isGoogleSignInConfigured,
    signInWithGoogle: () => runNative('google', requestGoogleSignIn),
    signInWithApple: () => runNative('apple', requestAppleSignIn),
    emailForReset: looksLikeEmail(fields.email) ? fields.email.trim() : undefined,
  };
}

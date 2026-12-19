import { useRef, useState } from 'react';
import { isApiConfigured } from '@/api/config';
import { hasApiErrorCode } from '@/api/errors';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import type { SignInResult } from '../actions';
import { isPendingVerification, type PendingVerification } from '../pendingVerification';
import { describeAccountError } from '../describeAccountError';
import { providerErrorMessage } from '../socialSignIn';

export type SignInMethod = 'email' | 'google' | 'apple';
export type FormError = { message: string; existingEmail?: string };
export const NOT_CONNECTED_MESSAGE = 'No account server is connected yet.';

type Options = {
  setError: (error: FormError | null) => void;
  onSignedIn: (result: SignInResult) => void;
  /** A code was mailed and the person is not signed in: Create account on a new address, or Log in to an unconfirmed one. */
  onNeedsVerification: (pending: PendingVerification) => void;
  /** The age dialog's turn at a failure: true when it took it. */
  handleAgeFailure: (error: unknown) => boolean;
  /** What Create account was given, to offer Log in when the server says it has an account. */
  typedEmail: string;
};

/** One sign-in at a time: the busy method, the guard against a double tap, and what a failure says. Leak-free: nothing is set after unmount. */
export function useSignInRunner({ setError, onSignedIn, onNeedsVerification, handleAgeFailure, typedEmail }: Options) {
  const isMountedRef = useIsMountedRef();
  const isSendingRef = useRef(false);
  const [busyMethod, setBusyMethod] = useState<SignInMethod | null>(null);

  const runSignIn = async (method: SignInMethod, signInWork: () => Promise<SignInResult | PendingVerification | null>) => {
    if (!isApiConfigured) {
      setError({ message: NOT_CONNECTED_MESSAGE });
      return;
    }
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setBusyMethod(method);
    setError(null);
    try {
      const result = await signInWork();
      if (isPendingVerification(result)) onNeedsVerification(result);
      else if (result) onSignedIn(result);
    } catch (error) {
      if (!isMountedRef.current) return;
      // Log in to an address nobody has confirmed: the server mailed a fresh code, so the code screen is next.
      if (method === 'email' && hasApiErrorCode(error, 'email_unverified')) return onNeedsVerification({ kind: 'needsVerification', email: typedEmail.trim() });
      if (handleAgeFailure(error)) return;
      const providerMessage = providerErrorMessage(error);
      if (providerMessage) console.warn(`[reviewer] ${method} sign-in failed`, error);
      const message = providerMessage ?? describeAccountError(error, 'Signing in needs a connection. Connect and try again.');
      if (message) setError({ message, existingEmail: hasApiErrorCode(error, 'email_taken') ? typedEmail.trim() : undefined });
    } finally {
      isSendingRef.current = false;
      if (isMountedRef.current) setBusyMethod(null);
    }
  };

  return { busyMethod, setBusyMethod, runSignIn, isMountedRef };
}

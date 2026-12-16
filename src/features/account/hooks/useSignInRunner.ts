import { useRef, useState } from 'react';
import { isApiConfigured } from '@/api/config';
import { hasApiErrorCode } from '@/api/errors';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import type { SignInResult } from '../actions';
import { describeAccountError } from '../describeAccountError';
import { providerErrorMessage } from '../socialSignIn';

export type SignInMethod = 'email' | 'google' | 'apple';
export type FormError = { message: string; existingEmail?: string };
export const NOT_CONNECTED_MESSAGE = 'No account server is connected yet.';

type Options = {
  setError: (error: FormError | null) => void;
  onSignedIn: (result: SignInResult) => void;
  /** The age dialog's turn at a failure: true when it took it. */
  handleAgeFailure: (error: unknown) => boolean;
  /** What Create account was given, to offer Log in when the server says it has an account. */
  typedEmail: string;
};

/** One sign-in at a time: the busy method, the guard against a double tap, and what a failure says. Leak-free: nothing is set after unmount. */
export function useSignInRunner({ setError, onSignedIn, handleAgeFailure, typedEmail }: Options) {
  const isMountedRef = useIsMountedRef();
  const isSendingRef = useRef(false);
  const [busyMethod, setBusyMethod] = useState<SignInMethod | null>(null);

  const runSignIn = async (method: SignInMethod, signInWork: () => Promise<SignInResult | null>) => {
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
      if (result) onSignedIn(result);
    } catch (error) {
      if (!isMountedRef.current || handleAgeFailure(error)) return;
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

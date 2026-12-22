import { signInWithNative, type SignInResult } from '../actions';
import type { PendingNativeSignIn } from '../socialSignIn';
import type { SignInMethod } from './useSignInRunner';

type RunSignIn = (method: SignInMethod, work: () => Promise<SignInResult | null>) => Promise<void>;

/**
 * Google or Apple on the phone: the sheet opens, and what it returns goes to the server as it is. A first sign-in makes
 * the account. Backing out of the sheet is a null and sends nothing.
 */
export function useNativeSignIn(runSignIn: RunSignIn) {
  return (method: 'google' | 'apple', request: () => Promise<PendingNativeSignIn | null>) => {
    void runSignIn(method, async () => {
      const pending = await request();
      return pending ? signInWithNative(pending) : null;
    });
  };
}

import { hasApiErrorCode } from '@/api/errors';
import { signInWithNative, type SignInResult } from '../actions';
import type { PendingNativeSignIn } from '../socialSignIn';
import type { PendingAgeSignIn } from './ageSignInErrors';
import type { SignInMethod } from './useSignInRunner';

type Options = {
  runSignIn: (method: SignInMethod, work: () => Promise<SignInResult | null>) => Promise<void>;
  askAge: (pending: PendingAgeSignIn) => void;
  isMounted: () => boolean;
  /** Create account, and this phone refused an under-11 in the last 24 hours: say so before any sheet opens. */
  isRefusedBeforeSheet: () => boolean;
};

/**
 * Google or Apple on the phone. The credential is sent with no age; a first sign-in the server will not make an account
 * of answers `age_confirmation_required`, and the age dialog then sends the same credential again (never a second sheet).
 */
export function useNativeSignIn({ runSignIn, askAge, isMounted, isRefusedBeforeSheet }: Options) {
  return (method: 'google' | 'apple', request: () => Promise<PendingNativeSignIn | null>) => {
    if (isRefusedBeforeSheet()) return askAge({ provider: 'blocked' });
    void runSignIn(method, async () => {
      const pending = await request();
      if (!pending) return null;
      try {
        return await signInWithNative(pending);
      } catch (error) {
        if (!hasApiErrorCode(error, 'age_confirmation_required')) throw error;
        if (isMounted()) askAge(pending);
        return null;
      }
    });
  };
}

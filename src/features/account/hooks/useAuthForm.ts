import { useState } from 'react';
import { isApiConfigured } from '@/api/config';
import { OfflineError } from '@/api/errors';
import { useAccount } from '@/state/AccountProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { createAccount, requestAppleSignIn, requestGoogleSignIn, signInWithEmail, signInWithNative, type SignInResult } from '../actions';
import type { AuthMode } from '../components/AuthModeTabs';
import { useAppleWebSignIn } from '../appleWeb/useAppleWebSignIn';
import type { AppleWebResult } from '../appleWeb/appleWebSignIn';
import { describeAccountError } from '../describeAccountError';
import type { PendingVerification } from '../pendingVerification';
import { looksLikeEmail } from '../passwordRules';
import { isGoogleSignInConfigured } from '../socialSignIn';
import { useAgeDialogFlow } from './useAgeDialogFlow';
import { useAuthFormFields } from './useAuthFormFields';
import { useDeclaredAge } from './useDeclaredAge';
import { useIsAppleAvailable } from './useIsAppleAvailable';
import { useNativeSignIn } from './useNativeSignIn';
import { NOT_CONNECTED_MESSAGE, useSignInRunner, type FormError } from './useSignInRunner';

export type { SignInMethod } from './useSignInRunner';

/** Where the "Enter your code" screen is opened with: the address, and which tab it came from (for its back label). */
export type VerificationRoute = { email: string; mode: AuthMode };

/**
 * gradely-app's sign-in form: Log in and Create account on one screen, each tab keeping its own fields, and the Apple
 * and Google buttons under it. Create account, and a first Google or Apple sign-in, go through the age dialog.
 */
export function useAuthForm(onNeedsVerification: (route: VerificationRoute) => void) {
  const { applySession } = useAccount();
  const [error, setError] = useState<FormError | null>(null);
  const isAppleAvailable = useIsAppleAvailable();
  const isMountedRef = useIsMountedRef();
  const { mode, setMode, isSignup, fields, hasValidFields, passwordRules, clearAll, carryEmailToLogIn, ...fieldSetters } = useAuthFormFields(() => setError(null));
  const declaredAge = useDeclaredAge();
  const age = useAgeDialogFlow(declaredAge, () => setError(null));

  /** A sign-in that worked: the fields are emptied (a password left in one is readable by anyone who taps Show) and the navigator follows the new session. */
  const finishSignedIn = (result: SignInResult) => {
    if (isMountedRef.current) {
      clearAll();
      age.finishAge();
    }
    applySession(result.session, result.user);
  };

  /** A code was mailed: the age dialog is done, the fields stay (Back returns to them) and the code screen opens. */
  const openCodeScreen = (pending: PendingVerification) => {
    if (isMountedRef.current) age.finishAge();
    onNeedsVerification({ email: pending.email, mode });
  };

  const { busyMethod, setBusyMethod, runSignIn } = useSignInRunner({ setError, onSignedIn: finishSignedIn, onNeedsVerification: openCodeScreen, handleAgeFailure: age.handleAgeFailure, typedEmail: fields.email });

  const appleWeb = useAppleWebSignIn({
    setBusy: (isBusy) => setBusyMethod(isBusy ? 'apple' : null),
    onResult: (result: AppleWebResult) => {
      if (result.kind === 'signedIn') finishSignedIn(result.signIn);
      else if (result.kind === 'ageConfirmationRequired') age.askAge({ provider: 'appleWeb' });
      else if (result.kind === 'ageRefused') age.showAgeAnswer(result.code === 'age_too_young' ? 'too_young' : 'guardian_required');
      else if (result.kind === 'offline') declaredAge.showMessage(describeAccountError(new OfflineError()));
      else if (result.kind === 'failed') {
        age.closeAge();
        setError({ message: result.message });
      }
    },
  });

  const runNative = useNativeSignIn({
    runSignIn,
    askAge: age.askAge,
    isMounted: () => isMountedRef.current,
    isRefusedBeforeSheet: () => isSignup && declaredAge.checkBlocked(),
  });

  /** "Continue" on the dialog: the age goes with the sign-in that asked for it. Under 11 is refused here, with no request. */
  const continueAge = () => {
    const declared = declaredAge.readDeclaredAge();
    const pending = age.pendingAge;
    if (!pending || pending.provider === 'blocked' || !declared || busyMethod !== null) return;
    if (declaredAge.band === 'under_11') return declaredAge.refuse();
    if (pending.provider === 'appleWeb') {
      setError(null);
      void appleWeb.confirmAge(declared);
    } else if (pending.provider === 'email') {
      const { email, password } = fields;
      void runSignIn('email', () => createAccount({ email, password, declaredAge: declared }));
    } else {
      void runSignIn(pending.provider, () => signInWithNative(pending, declared));
    }
  };

  return {
    mode,
    declaredAge,
    isAgeDialogBusy: busyMethod !== null,
    continueAge,
    cancelAge: age.closeAge,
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
      if (isSignup) return age.askAge({ provider: 'email' });
      const { email, password } = fields;
      void runSignIn('email', () => signInWithEmail(email, password));
    },
    isAppleAvailable,
    signInWithAppleOnWeb: () => {
      if (!isApiConfigured) return setError({ message: NOT_CONNECTED_MESSAGE });
      if (isSignup && declaredAge.checkBlocked()) return age.askAge({ provider: 'appleWeb' });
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

import { useEffect, useMemo, useState } from 'react';
import { isApiConfigured } from '@/api/config';
import { hasApiErrorCode } from '@/api/errors';
import { useAccount } from '@/state/AccountProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { createAccount, requestAppleSignIn, requestGoogleSignIn, signInWithEmail, signInWithNative, type SignInResult } from '../actions';
import type { AuthMode } from '../components/AuthModeTabs';
import { useAppleWebSignIn } from '../appleWeb/useAppleWebSignIn';
import type { AppleWebResult } from '../appleWeb/appleWebSignIn';
import { describeAccountError } from '../describeAccountError';
import { listPasswordRules, looksLikeEmail, meetsPasswordRules } from '../passwordRules';
import { isAppleSignInAvailable, isGoogleSignInConfigured, providerErrorMessage, type PendingNativeSignIn } from '../socialSignIn';
import { useAgeBox } from './useAgeBox';

export type SignInMethod = 'email' | 'google' | 'apple';
/** A first social sign-in the server will not turn into an account until the person says they are 16 or older. */
export type PendingAgeSignIn = PendingNativeSignIn | { provider: 'appleWeb' };
type AuthFormFields = { email: string; password: string; confirmation: string };
const EMPTY_FIELDS: AuthFormFields = { email: '', password: '', confirmation: '' };
const NOT_CONNECTED_MESSAGE = 'No account server is connected yet.';

/**
 * gradely-app's sign-in form: Log in and Create account on one screen, each
 * tab keeping its own fields, and the Apple and Google buttons under it.
 */
export function useAuthForm() {
  const { applySession } = useAccount();
  const isMountedRef = useIsMountedRef();
  const [mode, setMode] = useState<AuthMode>('login');
  // What was typed under Log in is somebody's existing account; it does not carry over to Create account.
  const [fieldsByMode, setFieldsByMode] = useState<Record<AuthMode, AuthFormFields>>({ login: EMPTY_FIELDS, signup: EMPTY_FIELDS });
  const [busyMethod, setBusyMethod] = useState<SignInMethod | null>(null);
  const [error, setError] = useState<{ message: string; existingEmail?: string } | null>(null);
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);
  const [pendingAge, setPendingAge] = useState<PendingAgeSignIn | null>(null);
  const ageBox = useAgeBox();

  useEffect(() => {
    let isMounted = true;
    void isAppleSignInAvailable().then((isAvailable) => {
      if (isMounted) setIsAppleAvailable(isAvailable);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const isSignup = mode === 'signup';
  const fields = fieldsByMode[mode];
  const setField = (patch: Partial<AuthFormFields>) => {
    setError(null);
    setFieldsByMode((all) => ({ ...all, [mode]: { ...all[mode], ...patch } }));
  };

  const passwordRules = useMemo(() => listPasswordRules(fields.password, fields.confirmation), [fields.password, fields.confirmation]);
  const canSubmit =
    busyMethod === null &&
    looksLikeEmail(fields.email) &&
    (isSignup ? meetsPasswordRules(fields.password, fields.confirmation) : fields.password.length > 0);

  /** A sign-in that worked: the fields are emptied (a password left in one is readable by anyone who taps Show) and the navigator follows the new session. */
  const finishSignedIn = (result: SignInResult) => {
    if (isMountedRef.current) {
      setFieldsByMode({ login: EMPTY_FIELDS, signup: EMPTY_FIELDS });
      ageBox.clear();
    }
    applySession(result.session, result.user);
  };

  const appleWeb = useAppleWebSignIn({
    setBusy: (isBusy) => setBusyMethod(isBusy ? 'apple' : null),
    onResult: (result: AppleWebResult) => {
      if (result.kind === 'signedIn') finishSignedIn(result.signIn);
      else if (result.kind === 'failed') setError({ message: result.message });
      else if (result.kind === 'ageConfirmationRequired') setPendingAge({ provider: 'appleWeb' });
    },
  });

  const runSignIn = async (method: SignInMethod, signInWork: () => Promise<SignInResult | null>) => {
    if (!isApiConfigured) {
      setError({ message: NOT_CONNECTED_MESSAGE });
      return;
    }
    setBusyMethod(method);
    setError(null);
    try {
      const result = await signInWork();
      if (result) finishSignedIn(result);
    } catch (error) {
      if (!isMountedRef.current) return;
      const providerMessage = providerErrorMessage(error);
      if (providerMessage) console.warn(`[reviewer] ${method} sign-in failed`, error);
      const message = providerMessage ?? describeAccountError(error, 'Signing in needs a connection. Connect and try again.');
      if (message) setError({ message, existingEmail: hasApiErrorCode(error, 'email_taken') ? fields.email.trim() : undefined });
    } finally {
      if (isMountedRef.current) setBusyMethod(null);
    }
  };

  /** Google or Apple. On Create account the box must be ticked first; on Log in a new person is asked by the dialog instead. */
  const runNative = (method: 'google' | 'apple', request: () => Promise<PendingNativeSignIn | null>) => {
    if (isSignup && !ageBox.requireTicked()) return;
    void runSignIn(method, async () => {
      const pending = await request();
      if (!pending) return null;
      try {
        return await signInWithNative(pending, isSignup);
      } catch (error) {
        if (!hasApiErrorCode(error, 'age_confirmation_required')) throw error;
        if (isMountedRef.current) setPendingAge(pending);
        return null;
      }
    });
  };

  /** "I am 16 or older" on the dialog: the same Google or Apple answer is sent again (Android's Apple: the handoff Apple's page gave, still unspent). */
  const confirmAge = () => {
    const pending = pendingAge;
    setPendingAge(null);
    if (!pending) return;
    if (pending.provider === 'appleWeb') {
      setError(null);
      void appleWeb.confirmAge();
      return;
    }
    void runSignIn(pending.provider, () => signInWithNative(pending, true));
  };

  return {
    mode,
    ageBox,
    isAgeDialogOpen: pendingAge !== null,
    confirmAge,
    cancelAge: () => {
      if (pendingAge?.provider === 'appleWeb') appleWeb.cancelAge();
      setPendingAge(null);
    },
    switchMode: (next: AuthMode) => {
      setError(null);
      setMode(next);
    },
    isSignup,
    fields,
    setEmail: (email: string) => setField({ email }),
    setPassword: (password: string) => setField({ password }),
    setConfirmation: (confirmation: string) => setField({ confirmation }),
    passwordRules,
    canSubmit,
    busyMethod,
    error,
    /** Create account said the email has an account: carry it to Log in, without the password. */
    logInWithExistingEmail: () => {
      if (!error?.existingEmail) return;
      setFieldsByMode((all) => ({ ...all, login: { ...EMPTY_FIELDS, email: error.existingEmail ?? '' } }));
      setError(null);
      setMode('login');
    },
    submit: () => {
      if (!canSubmit) return;
      if (isSignup && !ageBox.requireTicked()) return;
      const { email, password } = fields;
      void runSignIn('email', () => (isSignup ? createAccount({ email, password, ageConfirmed: true }) : signInWithEmail(email, password)));
    },
    isAppleAvailable,
    signInWithAppleOnWeb: () => {
      if (!isApiConfigured) return setError({ message: NOT_CONNECTED_MESSAGE });
      if (isSignup && !ageBox.requireTicked()) return;
      setError(null);
      void appleWeb.signIn(isSignup);
    },
    isAppleWebFinishing: appleWeb.finishing,
    isGoogleAvailable: isGoogleSignInConfigured,
    signInWithGoogle: () => runNative('google', requestGoogleSignIn),
    signInWithApple: () => runNative('apple', requestAppleSignIn),
    emailForReset: looksLikeEmail(fields.email) ? fields.email.trim() : undefined,
  };
}

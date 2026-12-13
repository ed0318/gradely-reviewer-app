import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/**
 * "I'm 16 or older" (Ed, 13 Dec): the Create account tab has an unticked box that gates Create account, Apple and
 * Google; a first Google or Apple sign-in on Log in is refused by the server with `age_confirmation_required`, and the
 * "One more thing" dialog sends the same Google or Apple answer again with the confirmation.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/api/config', () => ({ isApiConfigured: true }));
const applySession = vi.fn();
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => ({ applySession }) }));

const createAccount = vi.fn();
const signInWithEmail = vi.fn();
const requestGoogleSignIn = vi.fn();
const requestAppleSignIn = vi.fn();
const signInWithNative = vi.fn();
vi.mock('../actions', () => ({
  createAccount: (...args: unknown[]) => createAccount(...args),
  signInWithEmail: (...args: unknown[]) => signInWithEmail(...args),
  requestGoogleSignIn: () => requestGoogleSignIn(),
  requestAppleSignIn: () => requestAppleSignIn(),
  signInWithNative: (...args: unknown[]) => signInWithNative(...args),
}));
vi.mock('../socialSignIn', () => ({
  isAppleSignInAvailable: async () => false,
  isGoogleSignInConfigured: true,
  providerErrorMessage: () => null,
}));
const appleWebSignIn = vi.fn();
const appleWebConfirmAge = vi.fn();
const appleWebCancelAge = vi.fn();
let appleWebOptions: { onResult: (result: { kind: string }) => void } | null = null;
vi.mock('../appleWeb/useAppleWebSignIn', () => ({
  useAppleWebSignIn: (options: { onResult: (result: { kind: string }) => void }) => {
    appleWebOptions = options;
    return { signIn: appleWebSignIn, confirmAge: appleWebConfirmAge, cancelAge: appleWebCancelAge, finishing: false };
  },
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError } = await import('@/api/errors');
const { useAuthForm } = await import('../hooks/useAuthForm');

const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const GOOGLE = { provider: 'google' as const, idToken: 'id-token' };
const AGE_REQUIRED = () => new ApiError(422, 'age_confirmation_required', 'Confirm you are 16 or older to finish making your account.');

function openSignup() {
  const form = renderHook(() => useAuthForm());
  form.result.switchMode('signup');
  form.result.setEmail('ana@example.com');
  form.result.setPassword('Reviewer123');
  form.result.setConfirmation('Reviewer123');
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  createAccount.mockResolvedValue(RESULT);
  signInWithNative.mockResolvedValue(RESULT);
  requestGoogleSignIn.mockResolvedValue(GOOGLE);
});
afterEach(() => cleanupHooks());

describe('Create account tab', () => {
  it('starts with the box unticked and sends nothing until it is ticked', async () => {
    const form = openSignup();
    expect(form.result.ageBox).toMatchObject({ isTicked: false, showsError: false });
    form.result.submit();
    await settle();
    expect(createAccount).not.toHaveBeenCalled();
    expect(form.result.ageBox.showsError).toBe(true);
  });

  it('ticking the box clears the error, and Create account then sends age_confirmed', async () => {
    const form = openSignup();
    form.result.submit();
    form.result.ageBox.toggle();
    expect(form.result.ageBox).toMatchObject({ isTicked: true, showsError: false });
    form.result.submit();
    await settle();
    expect(createAccount).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'Reviewer123', ageConfirmed: true });
  });

  it('Google and Apple on the tab need the same box, before any sheet opens', async () => {
    const form = openSignup();
    form.result.signInWithGoogle();
    form.result.signInWithApple();
    form.result.signInWithAppleOnWeb();
    await settle();
    expect(requestGoogleSignIn).not.toHaveBeenCalled();
    expect(requestAppleSignIn).not.toHaveBeenCalled();
    expect(appleWebSignIn).not.toHaveBeenCalled();
    expect(form.result.ageBox.showsError).toBe(true);
  });

  it('with the box ticked, Google and Apple on the web send the confirmation with them', async () => {
    const form = openSignup();
    form.result.ageBox.toggle();
    form.result.signInWithGoogle();
    await settle();
    expect(signInWithNative).toHaveBeenCalledWith(GOOGLE, true);
  });

  it("with the box ticked, Android's Apple page is told too", () => {
    const form = openSignup();
    form.result.ageBox.toggle();
    form.result.signInWithAppleOnWeb();
    expect(appleWebSignIn).toHaveBeenCalledWith(true);
  });

  it('the box is not on the Log in tab: Log in never needs it', async () => {
    const form = renderHook(() => useAuthForm());
    form.result.setEmail('ana@example.com');
    form.result.setPassword('secret');
    signInWithEmail.mockResolvedValue(RESULT);
    form.result.submit();
    await settle();
    expect(signInWithEmail).toHaveBeenCalledWith('ana@example.com', 'secret');
  });
});

describe('"One more thing" on Log in (a first Google or Apple sign-in)', () => {
  it('opens when the server says the age confirmation is needed, with no error line', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm());
    form.result.signInWithGoogle();
    await settle();
    expect(signInWithNative).toHaveBeenCalledWith(GOOGLE, false);
    expect(form.result).toMatchObject({ isAgeDialogOpen: true, error: null, busyMethod: null });
  });

  it('"I am 16 or older" sends the same Google answer again, without asking Google twice', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm());
    form.result.signInWithGoogle();
    await settle();
    form.result.confirmAge();
    await settle();
    expect(requestGoogleSignIn).toHaveBeenCalledTimes(1);
    expect(signInWithNative).toHaveBeenLastCalledWith(GOOGLE, true);
    expect(form.result.isAgeDialogOpen).toBe(false);
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
  });

  it('Cancel closes it and sends nothing more', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm());
    form.result.signInWithGoogle();
    await settle();
    form.result.cancelAge();
    expect(form.result.isAgeDialogOpen).toBe(false);
    expect(signInWithNative).toHaveBeenCalledTimes(1);
  });

  it("Android's Apple page: the dialog opens on the server's word, and confirming sends the held handoff, not a new page", async () => {
    const form = renderHook(() => useAuthForm());
    appleWebOptions?.onResult({ kind: 'ageConfirmationRequired' });
    expect(form.result.isAgeDialogOpen).toBe(true);
    form.result.confirmAge();
    expect(appleWebConfirmAge).toHaveBeenCalledOnce();
    expect(appleWebSignIn).not.toHaveBeenCalled();
    expect(form.result.isAgeDialogOpen).toBe(false);
  });

  it("Cancel on Android's Apple dialog drops the held handoff", () => {
    const form = renderHook(() => useAuthForm());
    appleWebOptions?.onResult({ kind: 'ageConfirmationRequired' });
    form.result.cancelAge();
    expect(appleWebCancelAge).toHaveBeenCalledOnce();
    expect(form.result.isAgeDialogOpen).toBe(false);
  });

  it('another refusal is shown as an error, not as the dialog', async () => {
    signInWithNative.mockRejectedValueOnce(new ApiError(401, 'social_sign_in_failed', 'No.'));
    const form = renderHook(() => useAuthForm());
    form.result.signInWithGoogle();
    await settle();
    expect(form.result.isAgeDialogOpen).toBe(false);
    expect(form.result.error?.message).toBe('That sign-in did not go through. Try again, or use your email.');
  });
});

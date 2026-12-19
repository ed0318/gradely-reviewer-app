import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/**
 * The birth month and year (Ed, 16 Dec): Create account opens the age dialog; a first Google or Apple sign-in is
 * refused by the server with `age_confirmation_required`, and the dialog sends the same Google or Apple answer again
 * with the age. Under 11 is refused with no request; the server's own refusals keep the dialog open.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/api/config', () => ({ isApiConfigured: true }));
const applySession = vi.fn();
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => ({ applySession }) }));

const keystore = vi.hoisted(() => ({
  setItemAsync: vi.fn(async () => undefined),
  getItem: vi.fn((): string | null => null),
  getItemAsync: vi.fn(async () => null),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-secure-store', () => keystore);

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
let appleWebOptions: { onResult: (result: { kind: string; code?: string }) => void } | null = null;
vi.mock('../appleWeb/useAppleWebSignIn', () => ({
  useAppleWebSignIn: (options: { onResult: (result: { kind: string; code?: string }) => void }) => {
    appleWebOptions = options;
    return { signIn: appleWebSignIn, confirmAge: appleWebConfirmAge, finishing: false };
  },
}));
vi.mock('../appleWeb/appleWebSignIn', () => ({ dropHeldAppleHandoff: () => appleWebCancelAge() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError, OfflineError } = await import('@/api/errors');
const { clearUnderAgeBlock } = await import('../underAgeBlock');
const { useAuthForm } = await import('../hooks/useAuthForm');

const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const GOOGLE = { provider: 'google' as const, idToken: 'id-token' };
const AGE_REQUIRED = () => new ApiError(422, 'age_confirmation_required', 'Tell us your birth month and year to finish making your account.');
/** 13 and up on 16 Dec 2026. */
const ADULT = { birthYear: 2012, birthMonth: 1, isGuardianAgreed: false };

function openSignup() {
  const form = renderHook(() => useAuthForm(() => undefined));
  form.result.switchMode('signup');
  form.result.setEmail('ana@example.com');
  form.result.setPassword('Reviewer123');
  form.result.setConfirmation('Reviewer123');
  return form;
}

type Form = ReturnType<typeof openSignup>;
function pick(form: Form, year: string, month: string) {
  form.result.declaredAge.setYear(year);
  form.result.declaredAge.setMonth(month);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-12-16T04:00:00Z') });
  clearUnderAgeBlock();
  createAccount.mockResolvedValue(RESULT);
  signInWithNative.mockResolvedValue(RESULT);
  requestGoogleSignIn.mockResolvedValue(GOOGLE);
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('Create account tab', () => {
  it('opens the age dialog empty and sends nothing yet (AC1)', async () => {
    const form = openSignup();
    form.result.submit();
    await settle();
    expect(createAccount).not.toHaveBeenCalled();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, month: '', year: '', canContinue: false });
  });

  it('Continue sends the birth month and year with the email and password (AC3)', async () => {
    const form = openSignup();
    form.result.submit();
    pick(form, '2012', '1');
    form.result.continueAge();
    await settle();
    expect(createAccount).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'Reviewer123', declaredAge: ADULT });
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
    expect(form.result.declaredAge.isOpen).toBe(false);
  });

  it('sends the guardian tick for 11 and 12 (AC4)', async () => {
    const form = openSignup();
    form.result.submit();
    pick(form, '2013', '12');
    form.result.declaredAge.setGuardianAgreed(true);
    form.result.continueAge();
    await settle();
    expect(createAccount).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'Reviewer123', declaredAge: { birthYear: 2013, birthMonth: 12, isGuardianAgreed: true } });
  });

  it('refuses under 11 with no request, clears the fields, and keeps refusing for the session without the dialog fields (AC5)', async () => {
    const form = openSignup();
    form.result.submit();
    pick(form, '2015', '12');
    form.result.continueAge();
    await settle();
    expect(createAccount).not.toHaveBeenCalled();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true, month: '', year: '' });
    form.result.cancelAge();
    expect(form.result.declaredAge.isOpen).toBe(false);

    form.result.submit();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
    form.result.cancelAge();
    form.result.signInWithGoogle();
    form.result.signInWithApple();
    form.result.signInWithAppleOnWeb();
    await settle();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
    expect(requestGoogleSignIn).not.toHaveBeenCalled();
    expect(requestAppleSignIn).not.toHaveBeenCalled();
    expect(appleWebSignIn).not.toHaveBeenCalled();
  });

  it('sends one request on a double tap of Continue (AC7)', async () => {
    let finish: (value: SignInResult) => void = () => undefined;
    createAccount.mockReturnValueOnce(new Promise<SignInResult>((resolve) => (finish = resolve)));
    const form = openSignup();
    form.result.submit();
    pick(form, '2012', '1');
    form.result.continueAge();
    form.result.continueAge();
    expect(createAccount).toHaveBeenCalledTimes(1);
    finish(RESULT);
    await settle();
  });

  it('keeps the dialog and its values when offline, and says so (AC8)', async () => {
    createAccount.mockRejectedValueOnce(new OfflineError());
    const form = openSignup();
    form.result.submit();
    pick(form, '2012', '1');
    form.result.continueAge();
    await settle();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, month: '1', year: '2012', message: 'You appear to be offline. Connect and try again.' });
    expect(form.result.busyMethod).toBeNull();
    expect(form.result.error).toBeNull();
  });

  it("shows the server's refusal of a month this phone let through, and keeps the dialog (AC11)", async () => {
    createAccount.mockRejectedValueOnce(new ApiError(422, 'age_too_young', 'Gradely Reviewer is for ages 11 and up.'));
    const form = openSignup();
    form.result.submit();
    pick(form, '2015', '11');
    form.result.declaredAge.setGuardianAgreed(true);
    form.result.continueAge();
    await settle();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('shows the tick when the server asks for it (AC11)', async () => {
    createAccount.mockRejectedValueOnce(new ApiError(422, 'guardian_agreement_required', 'x'));
    const form = openSignup();
    form.result.submit();
    pick(form, '2013', '11');
    form.result.continueAge();
    await settle();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, showsGuardian: true, isGuardianAgreed: false, canContinue: false });
  });

  it('closes the dialog and shows an email already in use on the screen, where Log in is offered', async () => {
    createAccount.mockRejectedValueOnce(new ApiError(409, 'email_taken', 'x'));
    const form = openSignup();
    form.result.submit();
    pick(form, '2012', '1');
    form.result.continueAge();
    await settle();
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(form.result.error).toMatchObject({ existingEmail: 'ana@example.com' });
  });

  it('Cancel closes the dialog and creates nothing', async () => {
    const form = openSignup();
    form.result.submit();
    form.result.cancelAge();
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('the age dialog is not part of Log in', async () => {
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.setEmail('ana@example.com');
    form.result.setPassword('secret');
    signInWithEmail.mockResolvedValue(RESULT);
    form.result.submit();
    await settle();
    expect(signInWithEmail).toHaveBeenCalledWith('ana@example.com', 'secret');
    expect(form.result.declaredAge.isOpen).toBe(false);
  });
});

describe('a first Google or Apple sign-in', () => {
  it('sends the credential with no age at first, and never opens the dialog for an existing account (AC9)', async () => {
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.signInWithGoogle();
    await settle();
    expect(signInWithNative).toHaveBeenCalledWith(GOOGLE);
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(applySession).toHaveBeenCalled();
  });

  it('opens the dialog when the server asks for the age, with no error line (AC10)', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.signInWithGoogle();
    await settle();
    expect(form.result).toMatchObject({ error: null, busyMethod: null });
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, month: '', year: '' });
  });

  it('Continue sends the same Google answer again with the age, without asking Google twice (AC10)', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.signInWithGoogle();
    await settle();
    pick(form as Form, '2012', '1');
    form.result.continueAge();
    await settle();
    expect(requestGoogleSignIn).toHaveBeenCalledTimes(1);
    expect(signInWithNative).toHaveBeenLastCalledWith(GOOGLE, ADULT);
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
  });

  it('Cancel closes it and sends nothing more (AC10)', async () => {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.signInWithGoogle();
    await settle();
    form.result.cancelAge();
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(signInWithNative).toHaveBeenCalledTimes(1);
  });

  it("Android's Apple page: the dialog opens on the server's word, and Continue sends the held handoff with the age, not a new page (AC10)", () => {
    const form = renderHook(() => useAuthForm(() => undefined));
    appleWebOptions?.onResult({ kind: 'ageConfirmationRequired' });
    expect(form.result.declaredAge.isOpen).toBe(true);
    pick(form as Form, '2012', '1');
    form.result.continueAge();
    expect(appleWebConfirmAge).toHaveBeenCalledWith(ADULT);
    expect(appleWebSignIn).not.toHaveBeenCalled();
  });

  it("Cancel on Android's Apple dialog drops the held handoff", () => {
    const form = renderHook(() => useAuthForm(() => undefined));
    appleWebOptions?.onResult({ kind: 'ageConfirmationRequired' });
    form.result.cancelAge();
    expect(appleWebCancelAge).toHaveBeenCalledOnce();
    expect(form.result.declaredAge.isOpen).toBe(false);
  });

  it("Android's Apple page shows the server's refusals in the open dialog (AC11)", () => {
    const form = renderHook(() => useAuthForm(() => undefined));
    appleWebOptions?.onResult({ kind: 'ageConfirmationRequired' });
    appleWebOptions?.onResult({ kind: 'ageRefused', code: 'guardian_agreement_required' });
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: false, message: 'Ask your parent or guardian, then tick the box to go on.' });
    appleWebOptions?.onResult({ kind: 'ageRefused', code: 'age_too_young' });
    expect(form.result.declaredAge.isRefused).toBe(true);
  });

  it('another refusal is shown as an error, not as the dialog', async () => {
    signInWithNative.mockRejectedValueOnce(new ApiError(401, 'social_sign_in_failed', 'No.'));
    const form = renderHook(() => useAuthForm(() => undefined));
    form.result.signInWithGoogle();
    await settle();
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(form.result.error?.message).toBe('That sign-in did not go through. Try again, or use your email.');
  });
});

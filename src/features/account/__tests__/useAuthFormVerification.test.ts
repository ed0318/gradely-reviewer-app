import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/** Where the form goes when the server mails a code (AC1, AC13): Create account on a new address, and Log in to an unconfirmed one. */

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
vi.mock('../actions', () => ({
  createAccount: (...args: unknown[]) => createAccount(...args),
  signInWithEmail: (...args: unknown[]) => signInWithEmail(...args),
  requestGoogleSignIn: vi.fn(),
  requestAppleSignIn: vi.fn(),
  signInWithNative: vi.fn(),
}));
vi.mock('../socialSignIn', () => ({
  isAppleSignInAvailable: async () => false,
  isGoogleSignInConfigured: true,
  providerErrorMessage: () => null,
}));
vi.mock('../appleWeb/useAppleWebSignIn', () => ({ useAppleWebSignIn: () => ({ signIn: vi.fn(), confirmAge: vi.fn(), finishing: false }) }));
vi.mock('../appleWeb/appleWebSignIn', () => ({ dropHeldAppleHandoff: vi.fn() }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { ApiError } = await import('@/api/errors');
const { clearUnderAgeBlock } = await import('../underAgeBlock');
const { useAuthForm } = await import('../hooks/useAuthForm');

const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const ADULT_AGE = { year: '2012', month: '1' };
const openCodeScreen = vi.fn();

function fill(mode: 'login' | 'signup') {
  const form = renderHook(() => useAuthForm(openCodeScreen));
  if (mode === 'signup') form.result.switchMode('signup');
  form.result.setEmail(' ana@example.com ');
  form.result.setPassword('Reviewer123');
  if (mode === 'signup') form.result.setConfirmation('Reviewer123');
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-12-16T04:00:00Z') });
  clearUnderAgeBlock();
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('Create account', () => {
  it('a code was mailed: the age dialog closes, nobody is signed in and the code screen opens with the address and the tab (AC1)', async () => {
    createAccount.mockResolvedValueOnce({ kind: 'needsVerification', email: 'ana@example.com' });
    const form = fill('signup');
    form.result.submit();
    form.result.declaredAge.setYear(ADULT_AGE.year);
    form.result.declaredAge.setMonth(ADULT_AGE.month);
    form.result.continueAge();
    await settle();
    expect(openCodeScreen).toHaveBeenCalledExactlyOnceWith({ email: 'ana@example.com', mode: 'signup' });
    expect(applySession).not.toHaveBeenCalled();
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(form.result).toMatchObject({ error: null, busyMethod: null });
  });

  it('a server without codes yet signs the person in as before', async () => {
    createAccount.mockResolvedValueOnce(RESULT);
    const form = fill('signup');
    form.result.submit();
    form.result.declaredAge.setYear(ADULT_AGE.year);
    form.result.declaredAge.setMonth(ADULT_AGE.month);
    form.result.continueAge();
    await settle();
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
    expect(openCodeScreen).not.toHaveBeenCalled();
  });
});

describe('Log in', () => {
  it('email_unverified opens the code screen for the typed address, with the Log in back label, and shows no error (AC13)', async () => {
    signInWithEmail.mockRejectedValueOnce(new ApiError(403, 'email_unverified', 'Confirm your email to continue. Check your inbox for your code.'));
    const form = fill('login');
    form.result.submit();
    await settle();
    expect(openCodeScreen).toHaveBeenCalledExactlyOnceWith({ email: 'ana@example.com', mode: 'login' });
    expect(form.result).toMatchObject({ error: null, busyMethod: null });
  });

  it('a wrong password stays on the form with its error (AC13)', async () => {
    signInWithEmail.mockRejectedValueOnce(new ApiError(401, 'invalid_credentials', 'x'));
    const form = fill('login');
    form.result.submit();
    await settle();
    expect(openCodeScreen).not.toHaveBeenCalled();
    expect(form.result.error).toMatchObject({ message: 'That email or password is not right.' });
  });

  it('opens nothing when the form was closed before the answer came', async () => {
    const pending = deferred<never>();
    signInWithEmail.mockReturnValueOnce(pending.promise);
    const form = fill('login');
    form.result.submit();
    form.unmount();
    pending.reject(new ApiError(403, 'email_unverified', 'x'));
    await settle();
    expect(openCodeScreen).not.toHaveBeenCalled();
    expect(form.setsAfterUnmount).toBe(0);
  });
});

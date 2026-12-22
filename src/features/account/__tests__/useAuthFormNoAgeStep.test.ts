import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/**
 * reviewer-adults-only AC1, AC4, AC6, AC7: Create account and a first Google or Apple sign-in go straight to the server,
 * with no dialog and no age in the request, and a phone that still holds the old under-age refusal key is not blocked.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/api/config', () => ({ isApiConfigured: true }));
const applySession = vi.fn();
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => ({ applySession }) }));

const OLD_REFUSAL_KEY = 'reviewer.underAgeRefusal';
const keystore = vi.hoisted(() => ({
  setItemAsync: vi.fn(async () => undefined),
  getItem: vi.fn((): string | null => null),
  getItemAsync: vi.fn(async () => null),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-secure-store', () => keystore);

const createAccount = vi.fn();
const signInWithNative = vi.fn();
const requestGoogleSignIn = vi.fn();
const requestAppleSignIn = vi.fn();
vi.mock('../actions', () => ({
  createAccount: (...args: unknown[]) => createAccount(...args),
  signInWithEmail: vi.fn(),
  requestGoogleSignIn: () => requestGoogleSignIn(),
  requestAppleSignIn: () => requestAppleSignIn(),
  signInWithNative: (...args: unknown[]) => signInWithNative(...args),
}));
vi.mock('../socialSignIn', () => ({
  isAppleSignInAvailable: async () => true,
  isGoogleSignInConfigured: true,
  providerErrorMessage: () => null,
}));
vi.mock('../appleWeb/useAppleWebSignIn', () => ({ useAppleWebSignIn: () => ({ signIn: vi.fn(), finishing: false }) }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { OfflineError } = await import('@/api/errors');
const { useAuthForm } = await import('../hooks/useAuthForm');

const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const GOOGLE = { provider: 'google', idToken: 'google-token' } as const;
const APPLE = { provider: 'apple', credential: { idToken: 'apple-token' } } as const;
const openCodeScreen = vi.fn();

function fillSignUp() {
  const form = renderHook(() => useAuthForm(openCodeScreen));
  form.result.switchMode('signup');
  form.result.setEmail('ana@example.com');
  form.result.setPassword('Reviewer123');
  form.result.setConfirmation('Reviewer123');
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  keystore.getItem.mockReturnValue(null);
});
afterEach(cleanupHooks);

describe('Create account (AC1, AC6)', () => {
  it('sends at once, with only the email and the password', async () => {
    createAccount.mockResolvedValueOnce({ kind: 'needsVerification', email: 'ana@example.com' });
    const form = fillSignUp();
    form.result.submit();
    await settle();
    expect(createAccount).toHaveBeenCalledExactlyOnceWith({ email: 'ana@example.com', password: 'Reviewer123' });
    expect(openCodeScreen).toHaveBeenCalledExactlyOnceWith({ email: 'ana@example.com', mode: 'signup' });
  });

  it('a double tap sends one request', async () => {
    const pending = deferred<SignInResult>();
    createAccount.mockReturnValueOnce(pending.promise);
    const form = fillSignUp();
    form.result.submit();
    form.result.submit();
    expect(createAccount).toHaveBeenCalledOnce();
    pending.resolve(RESULT);
    await settle();
    expect(applySession).toHaveBeenCalledOnce();
  });

  it('offline: the offline message shows and nothing is created', async () => {
    createAccount.mockRejectedValueOnce(new OfflineError());
    const form = fillSignUp();
    form.result.submit();
    await settle();
    expect(form.result.error).toMatchObject({ message: 'Signing in needs a connection. Connect and try again.' });
    expect(applySession).not.toHaveBeenCalled();
    expect(openCodeScreen).not.toHaveBeenCalled();
  });
});

describe('a first Google or Apple sign-in (AC4)', () => {
  it.each([
    ['google', GOOGLE, requestGoogleSignIn],
    ['apple', APPLE, requestAppleSignIn],
  ] as const)('%s: the sheet, then one request with the credential only, then the session', async (_name, pending, request) => {
    request.mockResolvedValueOnce(pending);
    signInWithNative.mockResolvedValueOnce(RESULT);
    const form = renderHook(() => useAuthForm(openCodeScreen));
    if (pending.provider === 'google') form.result.signInWithGoogle();
    else form.result.signInWithApple();
    await settle();
    expect(signInWithNative).toHaveBeenCalledExactlyOnceWith(pending);
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
  });

  it('backing out of the sheet sends nothing', async () => {
    requestGoogleSignIn.mockResolvedValueOnce(null);
    const form = renderHook(() => useAuthForm(openCodeScreen));
    form.result.signInWithGoogle();
    await settle();
    expect(signInWithNative).not.toHaveBeenCalled();
    expect(applySession).not.toHaveBeenCalled();
  });
});

describe('a phone that still holds the old under-age refusal key (AC7)', () => {
  const STILL_FRESH = JSON.stringify({ refusedAt: Date.now() });

  it('does not block Create account, Google or Apple, and the key is neither read nor touched', async () => {
    keystore.getItem.mockImplementation(() => STILL_FRESH);
    createAccount.mockResolvedValueOnce(RESULT);
    requestGoogleSignIn.mockResolvedValueOnce(GOOGLE);
    requestAppleSignIn.mockResolvedValueOnce(APPLE);
    signInWithNative.mockResolvedValue(RESULT);

    const form = fillSignUp();
    form.result.submit();
    await settle();
    form.result.signInWithGoogle();
    await settle();
    form.result.signInWithApple();
    await settle();

    expect(createAccount).toHaveBeenCalledOnce();
    expect(requestGoogleSignIn).toHaveBeenCalledOnce();
    expect(requestAppleSignIn).toHaveBeenCalledOnce();
    expect(signInWithNative).toHaveBeenCalledTimes(2);
    expect(keystore.getItem).not.toHaveBeenCalledWith(OLD_REFUSAL_KEY);
    expect(keystore.deleteItemAsync).not.toHaveBeenCalled();
  });
});

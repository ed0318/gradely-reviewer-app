import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInResult } from '../actions';

/**
 * QA for reviewer-age-11-plus (T7 plan), the cases the builders' suites leave open:
 * - Q1 (orchestrator, 16 Dec): the under-11 block is for making an account only. Log in with Google or Apple still
 *   reaches an existing account; a new identity there gets the refusal, not the fields.
 * - G5, G6: a resend of a Google answer refused as too young, or no longer accepted, while the dialog was open.
 * - F4, F11: the tick comes back unticked; Cancel keeps what was typed.
 * - F8, V8, R5: the Year and Month lists and the band follow the server's clock in Manila, never the phone's clock
 *   or zone.
 * - F7: the block is in memory only.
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
vi.mock('../appleWeb/useAppleWebSignIn', () => ({
  useAppleWebSignIn: () => ({ signIn: appleWebSignIn, confirmAge: vi.fn(), finishing: false }),
}));
vi.mock('../appleWeb/appleWebSignIn', () => ({ dropHeldAppleHandoff: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError } = await import('@/api/errors');
const { noteServerDate } = await import('@/lib/serverClock');
const { pinPhoneZone } = await import('@/testing/phoneZone');
const { clearUnderAgeBlock, isUnderAgeBlocked } = await import('../underAgeBlock');
const { useAuthForm } = await import('../hooks/useAuthForm');
const { useDeclaredAge } = await import('../hooks/useDeclaredAge');

const RESULT = { session: { kind: 'signed_in' }, user: { id: 'u' } } as unknown as SignInResult;
const GOOGLE = { provider: 'google' as const, idToken: 'id-token' };
const AGE_REQUIRED = () => new ApiError(422, 'age_confirmation_required', 'Tell us your birth month and year to finish making your account.');

pinPhoneZone('America/Los_Angeles');

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date('2026-12-16T04:00:00Z') });
  keystore.getItem.mockReturnValue(null);
  clearUnderAgeBlock();
  createAccount.mockResolvedValue(RESULT);
  signInWithNative.mockResolvedValue(RESULT);
  requestGoogleSignIn.mockResolvedValue(GOOGLE);
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

function openSignup() {
  const form = renderHook(() => useAuthForm(() => undefined));
  form.result.switchMode('signup');
  form.result.setEmail('ana@example.com');
  form.result.setPassword('Reviewer123');
  form.result.setConfirmation('Reviewer123');
  return form;
}

type Form = ReturnType<typeof openSignup>;

/** Create account with Dec 2015 (under 11 on 16 Dec 2026): refused on the phone, then the dialog closed. */
async function refuseUnderElevenOnCreateAccount(form: Form) {
  form.result.submit();
  form.result.declaredAge.setYear('2015');
  form.result.declaredAge.setMonth('12');
  form.result.continueAge();
  await settle();
  expect(form.result.declaredAge.isRefused).toBe(true);
  form.result.cancelAge();
}

/** The server's Date header says it is `serverIso`, while the phone's own clock reads whatever was set. */
function anchorServerAt(serverIso: string) {
  noteServerDate(new Date(serverIso).toUTCString(), performance.now(), performance.now());
}

describe('after an under-11 refusal, Log in still works for an existing account (Q1)', () => {
  it('Google on the Log in tab sends the credential and signs in to the existing account', async () => {
    const form = openSignup();
    await refuseUnderElevenOnCreateAccount(form);

    form.result.switchMode('login');
    form.result.signInWithGoogle();
    await settle();

    expect(requestGoogleSignIn).toHaveBeenCalledOnce();
    expect(signInWithNative).toHaveBeenCalledWith(GOOGLE);
    expect(applySession).toHaveBeenCalledWith(RESULT.session, RESULT.user);
    expect(form.result.declaredAge.isOpen).toBe(false);
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('a new Google identity on the Log in tab gets the refusal, not the month and year, and Continue sends nothing', async () => {
    const form = openSignup();
    await refuseUnderElevenOnCreateAccount(form);
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());

    form.result.switchMode('login');
    form.result.signInWithGoogle();
    await settle();

    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
    form.result.continueAge();
    await settle();
    expect(signInWithNative).toHaveBeenCalledTimes(1);
    expect(applySession).not.toHaveBeenCalled();
  });

  it("Apple on Android's web page still starts from the Log in tab", async () => {
    const form = openSignup();
    await refuseUnderElevenOnCreateAccount(form);

    form.result.switchMode('login');
    form.result.signInWithAppleOnWeb();

    expect(appleWebSignIn).toHaveBeenCalledOnce();
    expect(form.result.declaredAge.isOpen).toBe(false);
  });
});

describe('a Google resend from the age dialog', () => {
  async function askedForAge() {
    signInWithNative.mockRejectedValueOnce(AGE_REQUIRED());
    const form = renderHook(() => useAuthForm(() => undefined)) as Form;
    form.result.signInWithGoogle();
    await settle();
    expect(form.result.declaredAge.isOpen).toBe(true);
    return form;
  }

  it('refused by the server as too young shows the refusal and blocks Create account for the session (G6)', async () => {
    const form = await askedForAge();
    form.result.declaredAge.setYear('2015');
    form.result.declaredAge.setMonth('11');
    form.result.declaredAge.setGuardianAgreed(true);
    signInWithNative.mockRejectedValueOnce(new ApiError(422, 'age_too_young', 'Gradely Reviewer is for ages 11 and up.'));
    form.result.continueAge();
    await settle();

    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true, month: '', year: '' });
    expect(isUnderAgeBlocked()).toBe(true);
    expect(applySession).not.toHaveBeenCalled();

    form.result.cancelAge();
    form.result.switchMode('signup');
    form.result.setEmail('ana@example.com');
    form.result.setPassword('Reviewer123');
    form.result.setConfirmation('Reviewer123');
    form.result.submit();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('no longer accepted by the server (the Google answer ran out while the dialog was open) closes it with a clear error and no session (G5)', async () => {
    const form = await askedForAge();
    form.result.declaredAge.setYear('2012');
    form.result.declaredAge.setMonth('1');
    signInWithNative.mockRejectedValueOnce(new ApiError(401, 'social_sign_in_failed', 'Google did not accept that sign-in.'));
    form.result.continueAge();
    await settle();

    expect(form.result.declaredAge).toMatchObject({ isOpen: false, isRefused: false });
    expect(form.result.error?.message).toBe('That sign-in did not go through. Try again, or use your email.');
    expect(applySession).not.toHaveBeenCalled();
    expect(isUnderAgeBlocked()).toBe(false);
  });

  it('a double tap on Continue sends the Google answer once (AC7)', async () => {
    const form = await askedForAge();
    form.result.declaredAge.setYear('2012');
    form.result.declaredAge.setMonth('1');
    let finish: (value: SignInResult) => void = () => undefined;
    signInWithNative.mockReturnValueOnce(new Promise<SignInResult>((resolve) => (finish = resolve)));

    form.result.continueAge();
    form.result.continueAge();

    expect(signInWithNative).toHaveBeenCalledTimes(2);
    expect(form.result.isAgeDialogBusy).toBe(true);
    finish(RESULT);
    await settle();
    expect(applySession).toHaveBeenCalledOnce();
  });
});

describe('the dialog fields', () => {
  it('Cancel keeps the email and password typed on Create account (F11)', async () => {
    const form = openSignup();
    form.result.submit();
    form.result.declaredAge.setYear('2012');
    form.result.cancelAge();

    expect(form.result.fields).toMatchObject({ email: 'ana@example.com', password: 'Reviewer123' });
    expect(form.result.canSubmit).toBe(true);
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('the tick comes back unticked after a switch to 13 and up and back to 11 to 12 (F4)', () => {
    const age = renderHook(() => useDeclaredAge());
    age.result.open();
    age.result.setYear('2015');
    age.result.setMonth('11');
    age.result.setGuardianAgreed(true);
    age.result.setYear('2013');
    expect(age.result).toMatchObject({ band: 'thirteen_plus', showsGuardian: false });
    age.result.setYear('2015');

    expect(age.result).toMatchObject({ band: 'eleven_to_twelve', showsGuardian: true, isGuardianAgreed: false, canContinue: false });
  });
});

describe("the lists and the band follow the server's clock in Manila (F8, R5)", () => {
  it('a phone clock set to January 2027 adds no 2027, and Dec 2015 is still under 11 by the server', () => {
    vi.setSystemTime(new Date('2027-01-02T04:00:00Z'));
    anchorServerAt('2026-12-16T04:00:00Z');

    const age = renderHook(() => useDeclaredAge());
    age.result.open();

    expect(age.result.yearOptions[0].id).toBe('2026');
    age.result.setYear('2015');
    age.result.setMonth('12');
    expect(age.result.band).toBe('under_11');
  });

  it('a phone clock set two days back still offers December and judges Nov 2015 as 11 to 12 (V1a)', () => {
    vi.setSystemTime(new Date('2026-12-14T04:00:00Z'));
    anchorServerAt('2026-12-16T04:00:00Z');

    const age = renderHook(() => useDeclaredAge());
    age.result.open();
    age.result.setYear('2015');
    age.result.setMonth('11');

    expect(age.result.band).toBe('eleven_to_twelve');
  });

  it('at 1 Dec 00:00 in Manila, while UTC and the phone are still in November, December this year is offered (V8)', () => {
    vi.setSystemTime(new Date('2026-11-30T16:00:00Z'));
    anchorServerAt('2026-11-30T16:00:00Z');

    const age = renderHook(() => useDeclaredAge());
    age.result.open();
    age.result.setYear('2026');

    expect(age.result.monthOptions.map((option) => option.label).at(-1)).toBe('December');
    age.result.setMonth('12');
    expect(age.result.month).toBe('12');
    expect(age.result.band).toBe('under_11');
  });
});

describe('the under-11 block is kept on the phone for 24 hours (Ed, 16 Dec; was F7, OQ2)', () => {
  it('writes only the time of the refusal to the keystore, never a birth date', async () => {
    const form = openSignup();
    await refuseUnderElevenOnCreateAccount(form);

    expect(isUnderAgeBlocked()).toBe(true);
    expect(keystore.setItemAsync).toHaveBeenCalledTimes(1);
    const [key, value] = keystore.setItemAsync.mock.calls[0] as unknown as [string, string];
    expect(key).toBe('reviewer.underAgeRefusal');
    expect(JSON.parse(value)).toEqual({ refusedAt: Date.now() });
    expect(value).not.toMatch(/2015|birth|month|year/i);
  });

  it('a fresh launch (nothing in memory) still has the block while the kept time is under 24 hours old', async () => {
    keystore.getItem.mockReturnValue(JSON.stringify({ refusedAt: Date.now() - 23 * 60 * 60 * 1000 }));
    clearUnderAgeBlock();
    expect(isUnderAgeBlocked()).toBe(true);

    const form = openSignup();
    form.result.submit();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('a Google sign-in on a phone with a kept refusal opens no sheet', () => {
    keystore.getItem.mockReturnValue(JSON.stringify({ refusedAt: Date.now() - 60_000 }));
    clearUnderAgeBlock();
    const form = openSignup();
    form.result.signInWithGoogle();
    expect(requestGoogleSignIn).not.toHaveBeenCalled();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('native Apple on a phone with a refusal kept from a previous launch opens no sheet', () => {
    keystore.getItem.mockReturnValue(JSON.stringify({ refusedAt: Date.now() - 60_000 }));
    clearUnderAgeBlock();
    const form = openSignup();
    form.result.signInWithApple();
    expect(requestAppleSignIn).not.toHaveBeenCalled();
    expect(signInWithNative).not.toHaveBeenCalled();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('Apple on the web (Android) on a phone with a refusal kept from a previous launch starts nothing', () => {
    keystore.getItem.mockReturnValue(JSON.stringify({ refusedAt: Date.now() - 60_000 }));
    clearUnderAgeBlock();
    const form = openSignup();
    form.result.signInWithAppleOnWeb();
    expect(appleWebSignIn).not.toHaveBeenCalled();
    expect(form.result.declaredAge).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('nothing in the sign-out or hand-over code touches the refusal key', () => {
    const files = ['features/account/actions.ts', 'features/account/session.ts', 'features/account/hooks/useSignOut.ts', 'api/tokens.ts', 'db/repositories/localData.ts'];
    for (const file of files) {
      const source = readFileSync(join(process.cwd(), 'src', file), 'utf8');
      expect(source).not.toContain('underAgeRefusal');
      expect(source).not.toContain('underAgeBlock');
    }
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sha256 } from '@noble/hashes/sha2.js';
import { encodeBase64 } from '@/lib/base64';
import type { DeclaredAge } from '../auth';
import { registerConfirmed } from '@/testing/registerConfirmed';

/** The dummy server's age rules, driven through the real client: the same answers reviewer-api gives. */

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));
let idCounter = 0;
const VERIFIER = 'v'.repeat(43);
const CHALLENGE = encodeBase64(sha256(new TextEncoder().encode(VERIFIER))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const age = (birthYear: number, birthMonth: number, isGuardianAgreed = false): DeclaredAge => ({ birthYear, birthMonth, isGuardianAgreed });
let emailNumber = 0;
const newEmail = () => `child${++emailNumber}@example.com`;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  // Today, 16 Dec 2026 in Manila.
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400, now: new Date('2026-12-16T04:00:00Z') });
  secureStore.clear();
  (await import('../mock/mockTransport')).configureMockServer({
    store: { load: () => null as never, save: () => undefined },
    createId: () => `mock-age-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function register(declaredAge: DeclaredAge) {
  return registerConfirmed({ email: newEmail(), password: 'reviewer123', declaredAge });
}

describe('register: the birth month and year', () => {
  it('makes a 13-and-up account with no tick, and says it is not under 13', async () => {
    expect(await register(age(2013, 11))).toMatchObject({ isUnder13: false });
  });

  it('asks the 11 and 12 band for the guardian tick, and says it is under 13 once ticked', async () => {
    await expect(register(age(2013, 12))).rejects.toMatchObject({ status: 422, code: 'guardian_agreement_required' });
    expect(await register(age(2013, 12, true))).toMatchObject({ isUnder13: true });
  });

  it('refuses under 11 and makes nothing', async () => {
    const { signIn } = await import('../auth');
    const declaredAge = age(2015, 12, true);
    const email = 'little@example.com';
    await expect((await import('../auth')).register({ email, password: 'reviewer123', declaredAge })).rejects.toMatchObject({ status: 422, code: 'age_too_young' });
    await expect(signIn(email, 'reviewer123')).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('turns 11 on the 1st of the month after the birth month, Manila time', async () => {
    vi.setSystemTime(new Date('2026-11-30T15:59:00Z'));
    await expect(register(age(2015, 11, true))).rejects.toMatchObject({ code: 'age_too_young' });
    vi.setSystemTime(new Date('2026-11-30T16:00:00Z'));
    expect(await register(age(2015, 11, true))).toMatchObject({ isUnder13: true });
  });

  it('flips is_under_13 to false when the person turns 13, without a new sign-in', async () => {
    const { fetchMe } = await import('../auth');
    await register(age(2013, 12, true));
    expect((await fetchMe()).isUnder13).toBe(true);
    vi.setSystemTime(new Date('2026-12-31T16:00:00Z'));
    expect((await fetchMe()).isUnder13).toBe(false);
  });

  it('refuses a month that has not come yet, and missing or wrong fields, as validation errors', async () => {
    vi.setSystemTime(new Date('2026-06-16T04:00:00Z'));
    await expect(register(age(2026, 12))).rejects.toMatchObject({ code: 'validation_failed', fieldErrors: { birth_month: expect.any(Array) } });
    await expect(register(age(1800, 1))).rejects.toMatchObject({ code: 'validation_failed', fieldErrors: { birth_year: ['Pick a real year.'] } });
    await expect(register(age(1990, 13))).rejects.toMatchObject({ code: 'validation_failed', fieldErrors: { birth_month: ['Pick a real month.'] } });
    const { requestResult } = await import('../client');
    await expect(requestResult('/auth/register', { method: 'POST', isPublic: true, body: { email: newEmail(), password: 'reviewer123' } })).rejects.toMatchObject({
      code: 'validation_failed',
      fieldErrors: { birth_month: ['Pick your birth month.'], birth_year: ['Pick your birth year.'] },
    });
  });
});

describe('first Google and Apple sign-ins', () => {
  it('ask for the age, refuse a young one, and make the account once it is accepted', async () => {
    const { signInWithGoogle } = await import('../auth');
    await expect(signInWithGoogle('google-token')).rejects.toMatchObject({ code: 'age_confirmation_required' });
    await expect(signInWithGoogle('google-token', age(2016, 3))).rejects.toMatchObject({ code: 'age_too_young' });
    await expect(signInWithGoogle('google-token', age(2014, 1))).rejects.toMatchObject({ code: 'guardian_agreement_required' });
    expect(await signInWithGoogle('google-token', age(2014, 1, true))).toMatchObject({ isUnder13: true, hasGoogle: true });
  });

  it('never ask an account that exists, and ignore the age sent', async () => {
    const { signInWithGoogle, signOut } = await import('../auth');
    await signInWithGoogle('google-token', age(1990, 6));
    await signOut();
    expect(await signInWithGoogle('google-token')).toMatchObject({ isUnder13: false });
    expect(await signInWithGoogle('google-token', age(2016, 3))).toMatchObject({ hasGoogle: true });
  });

  it('keep the Apple web handoff unspent through every refusal', async () => {
    const { startAppleWebSignIn, redeemAppleWebHandoff } = await import('../auth');
    const start = await startAppleWebSignIn(CHALLENGE, new AbortController().signal);
    const body = { state: start.state, handoff: 'H'.repeat(43), codeVerifier: VERIFIER };
    await expect(redeemAppleWebHandoff(body)).rejects.toMatchObject({ code: 'age_confirmation_required' });
    await expect(redeemAppleWebHandoff({ ...body, declaredAge: age(2016, 3) })).rejects.toMatchObject({ code: 'age_too_young' });
    await expect(redeemAppleWebHandoff({ ...body, declaredAge: age(2014, 1) })).rejects.toMatchObject({ code: 'guardian_agreement_required' });
    expect(await redeemAppleWebHandoff({ ...body, declaredAge: age(2014, 1, true) })).toMatchObject({ hasApple: true, isUnder13: true });
  });
});

describe('deleting the account', () => {
  it('leaves no row, so the birth month and year are gone with it', async () => {
    const { deleteAccount, signIn } = await import('../auth');
    const email = newEmail();
    await registerConfirmed({ email, password: 'reviewer123', declaredAge: age(2013, 12, true) });
    await deleteAccount();
    await expect(signIn(email, 'reviewer123')).rejects.toMatchObject({ code: 'invalid_credentials' });
  });
});

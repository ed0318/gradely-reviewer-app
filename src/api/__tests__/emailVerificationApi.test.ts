import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Sign-up and the sign-up code against a fake server: both answers to register, the code, the resend, and the header every request carries. */

const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };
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

const BASE_URL = 'http://api.test/v1';
const TOKEN_KEY = 'reviewer.token';
type FetchCall = { path: string; method: string; headers: Record<string, string>; body: unknown };
let fetchCalls: FetchCall[] = [];
let nextAnswer: { status: number; body: unknown; headers?: Record<string, string> } = { status: 200, body: {} };

const USER_PAYLOAD = { id: 'user-1', email: 'ana@example.com', first_name: '', last_name: '', is_email_verified: true, has_password: true, has_google: false, has_apple: false, balance_units: 40 };
const answerWith = (status: number, body: unknown) => {
  nextAnswer = { status, body };
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_URL', BASE_URL);
  secureStore.clear();
  fetchCalls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      fetchCalls.push({ path: url.replace(BASE_URL, ''), method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(init.body as string) : undefined });
      return new Response(JSON.stringify(nextAnswer.body), { status: nextAnswer.status });
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('register', () => {
  it('a server that confirms addresses: no token, a code was mailed, nothing is saved', async () => {
    answerWith(201, { success: true, message: 'We sent a code to your email.', result: { email: 'ana@example.com', needs_verification: true } });
    const { register } = await import('../auth');
    expect(await register({ email: 'ana@example.com', password: 'secret123', declaredAge: ADULT })).toEqual({ kind: 'needsVerification', email: 'ana@example.com' });
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
    expect(fetchCalls[0]).toMatchObject({ path: '/auth/register', method: 'POST', body: { email: 'ana@example.com', password: 'secret123', birth_year: 1990, birth_month: 6, guardian_agreed: false } });
  });

  it('shows the address the server answered with, and falls back to the typed one when the answer has none', async () => {
    answerWith(201, { success: true, message: 'OK.', result: { email: 'ana@example.com', needs_verification: true } });
    const { register } = await import('../auth');
    expect(await register({ email: 'ANA@example.com', password: 'secret123', declaredAge: ADULT })).toMatchObject({ email: 'ana@example.com' });
    answerWith(201, { success: true, message: 'OK.', result: { needs_verification: true } });
    expect(await register({ email: 'bea@example.com', password: 'secret123', declaredAge: ADULT })).toEqual({ kind: 'needsVerification', email: 'bea@example.com' });
  });

  it('a server that has not been updated yet: the session comes back, the token is kept and the user returned', async () => {
    answerWith(201, { success: true, message: 'Account created.', result: { token: 'jwt-1', token_type: 'bearer', expires_in: 3600, user: USER_PAYLOAD } });
    const { register } = await import('../auth');
    const outcome = await register({ email: 'ana@example.com', password: 'secret123', declaredAge: ADULT });
    expect(outcome).toMatchObject({ kind: 'signedIn', user: { id: 'user-1', email: 'ana@example.com', balanceUnits: 40 } });
    expect(secureStore.get(TOKEN_KEY)).toBe('jwt-1');
  });

  it('tells the server what this build can do, on every request', async () => {
    answerWith(201, { success: true, message: 'OK.', result: { email: 'ana@example.com', needs_verification: true } });
    const { register, resendVerificationCode } = await import('../auth');
    await register({ email: 'ana@example.com', password: 'secret123', declaredAge: ADULT });
    answerWith(200, { success: true, message: 'OK.' });
    await resendVerificationCode('ana@example.com');
    expect(fetchCalls.map((call) => call.headers['X-Gradely-Capabilities'])).toEqual(['email-verification', 'email-verification']);
  });

  it('refuses a taken address with the server code, and sends no token', async () => {
    answerWith(409, { success: false, code: 'email_taken', message: 'An account already uses that email. Sign in instead.' });
    const { register } = await import('../auth');
    await expect(register({ email: 'ana@example.com', password: 'secret123', declaredAge: ADULT })).rejects.toMatchObject({ status: 409, code: 'email_taken' });
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });
});

describe('verifyEmail', () => {
  it('sends the address and the six digits with no token, keeps the session and returns the user', async () => {
    answerWith(200, { success: true, message: 'Email confirmed.', result: { token: 'jwt-2', token_type: 'bearer', expires_in: 3600, user: USER_PAYLOAD } });
    const { verifyEmail } = await import('../auth');
    const user = await verifyEmail('ana@example.com', '123456');
    expect(fetchCalls[0]).toMatchObject({ path: '/auth/verify-email', method: 'POST', body: { email: 'ana@example.com', code: '123456' } });
    expect(fetchCalls[0].headers.Authorization).toBeUndefined();
    expect(user).toMatchObject({ id: 'user-1', isEmailVerified: true, balanceUnits: 40 });
    expect(secureStore.get(TOKEN_KEY)).toBe('jwt-2');
  });

  it.each([
    [422, 'invalid_code'],
    [422, 'code_expired'],
    [429, 'too_many_requests'],
  ])('a %i %s answer is thrown with its code and saves nothing', async (status, code) => {
    answerWith(status, { success: false, code, message: 'No.' });
    const { verifyEmail } = await import('../auth');
    await expect(verifyEmail('ana@example.com', '000000')).rejects.toMatchObject({ status, code });
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });
});

describe('resendVerificationCode', () => {
  it('posts the address with no token and resolves on the same answer whatever the account', async () => {
    answerWith(200, { success: true, message: 'If that account still needs confirming, a new code is on its way.' });
    const { resendVerificationCode } = await import('../auth');
    await expect(resendVerificationCode('ana@example.com')).resolves.toBeUndefined();
    expect(fetchCalls[0]).toMatchObject({ path: '/auth/verify-email/resend', method: 'POST', body: { email: 'ana@example.com' } });
    expect(fetchCalls[0].headers.Authorization).toBeUndefined();
  });

  it('throws the 429 so the screen can show the server words', async () => {
    answerWith(429, { success: false, code: 'too_many_requests', message: 'Too many codes asked for. Try again in an hour.' });
    const { resendVerificationCode } = await import('../auth');
    await expect(resendVerificationCode('ana@example.com')).rejects.toMatchObject({ status: 429, code: 'too_many_requests', message: 'Too many codes asked for. Try again in an hour.' });
  });
});

describe('sign-in to an address nobody confirmed', () => {
  it('is a 403 email_unverified error, and no session is kept', async () => {
    answerWith(403, { success: false, code: 'email_unverified', message: 'Confirm your email to continue. Check your inbox for your code.' });
    const { signIn } = await import('../auth');
    await expect(signIn('ana@example.com', 'secret123')).rejects.toMatchObject({ status: 403, code: 'email_unverified' });
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });
});

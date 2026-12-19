import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** A grown-up's birth month and year: 13 and up whatever day the test runs. */
const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };

/** The dummy server's sign-up code: the same answers reviewer-api gives (AC1 to AC3, AC5, AC11, AC13, AC15). */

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
let savedState: unknown = null;
let idCounter = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 });
  secureStore.clear();
  savedState = null;
  (await import('../mock/mockTransport')).configureMockServer({
    store: { load: () => savedState as never, save: (state) => (savedState = JSON.parse(JSON.stringify(state))) },
    createId: () => `mock-code-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const NEW = { email: 'carlo@example.com', password: 'reviewer123', declaredAge: ADULT };

describe('dummy API: sign-up code', () => {
  it('sign-up makes a pending account: no session, no points, no token (AC1)', async () => {
    const { register, fetchMe } = await import('../auth');
    expect(await register(NEW)).toEqual({ kind: 'needsVerification', email: 'carlo@example.com' });
    expect(secureStore.has('reviewer.token')).toBe(false);
    await expect(fetchMe()).rejects.toMatchObject({ status: 401 });
  });

  it('any six digits confirm it, sign in, and bring the welcome 40 units once (AC5)', async () => {
    const { register, verifyEmail, fetchMe } = await import('../auth');
    const { listPointTransactions } = await import('../points');
    await register(NEW);
    const user = await verifyEmail('Carlo@Example.com', '000000');
    expect(user).toMatchObject({ email: 'carlo@example.com', isEmailVerified: true, balanceUnits: 40, sendableUnits: 0 });
    expect((await fetchMe()).balanceUnits).toBe(40);
    const history = await listPointTransactions({ page: 1 });
    expect(history.transactions).toHaveLength(1);
    // A second code for a confirmed account is "not right": nothing more is granted.
    await expect(verifyEmail('carlo@example.com', '111111')).rejects.toMatchObject({ status: 422, code: 'invalid_code' });
  });

  it('a short code, letters and an unknown address are all "not right" (AC6, AC8)', async () => {
    const { register, verifyEmail } = await import('../auth');
    await register(NEW);
    await expect(verifyEmail('carlo@example.com', '12345')).rejects.toMatchObject({ status: 422, code: 'invalid_code' });
    await expect(verifyEmail('carlo@example.com', 'abcdef')).rejects.toMatchObject({ status: 422, code: 'invalid_code' });
    await expect(verifyEmail('nobody@example.com', '123456')).rejects.toMatchObject({ status: 422, code: 'invalid_code' });
  });

  it('registering again with the same password sends the code again; another password is refused (AC3)', async () => {
    const { register } = await import('../auth');
    await register(NEW);
    expect(await register(NEW)).toEqual({ kind: 'needsVerification', email: 'carlo@example.com' });
    await expect(register({ ...NEW, password: 'another123' })).rejects.toMatchObject({ status: 409, code: 'email_taken', message: expect.stringContaining('waiting to be confirmed') });
  });

  it('a confirmed address is taken (AC2)', async () => {
    const { register } = await import('../auth');
    await expect(register({ ...NEW, email: 'ana@example.com' })).rejects.toMatchObject({ status: 409, code: 'email_taken' });
  });

  it('Log in to a pending account: wrong password is 401, the right one is 403 email_unverified (AC13)', async () => {
    const { register, signIn } = await import('../auth');
    await register(NEW);
    await expect(signIn(NEW.email, 'wrong-one')).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
    await expect(signIn(NEW.email, NEW.password)).rejects.toMatchObject({ status: 403, code: 'email_unverified' });
    expect(secureStore.has('reviewer.token')).toBe(false);
  });

  it('Send a new code answers 200 for any address and 422 for a malformed one (AC11)', async () => {
    const { register, resendVerificationCode } = await import('../auth');
    await register(NEW);
    await expect(resendVerificationCode(NEW.email)).resolves.toBeUndefined();
    await expect(resendVerificationCode('nobody@example.com')).resolves.toBeUndefined();
    await expect(resendVerificationCode('nope')).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
  });

  it('a password reset confirms a pending account and brings the welcome units once (AC15)', async () => {
    const { register, resetPassword, signIn } = await import('../auth');
    await register(NEW);
    await resetPassword({ email: NEW.email, code: '123456', password: 'newpassword1' });
    expect(await signIn(NEW.email, 'newpassword1')).toMatchObject({ isEmailVerified: true, balanceUnits: 40 });
  });

  it('a pending account keeps its pending state across a restart of the dummy server', async () => {
    const { register, verifyEmail } = await import('../auth');
    await register(NEW);
    (await import('../mock/mockTransport')).resetMockServer();
    expect(await verifyEmail(NEW.email, '123456')).toMatchObject({ isEmailVerified: true });
  });
});

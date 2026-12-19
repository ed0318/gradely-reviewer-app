import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { decodeBase64, encodeBase64 } from '@/lib/base64';
import { registerConfirmed } from '@/testing/registerConfirmed';

/** A grown-up's birth month and year: 13 and up whatever day the test runs. */
const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };

/** The dummy server, driven through the real client and area files, as the app uses it. */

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
    createId: () => `mock-id-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('dummy API', () => {
  it('signs in the seeded account and reads its balance and history', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { listPointTransactions } = await import('../points');

    const user = await signIn('ana@example.com', 'reviewer123');
    expect(user).toMatchObject({ firstName: 'Ana', lastName: 'Reyes', balanceUnits: 568 });
    expect((await fetchMe()).email).toBe('ana@example.com');

    const history = await listPointTransactions({ page: 1, perPage: 2 });
    expect(history.transactions.map((row) => row.examName)).toEqual(['Numerical drill #5', 'Pharmacology quick check']);
    expect(history.pagination).toMatchObject({ total: 21, lastPage: 11 });
    const searched = await listPointTransactions({ page: 1, search: 'english' });
    expect(searched.transactions.map((row) => row.examName)).toEqual(Array(4).fill('LET Gen Ed — English'));
  });

  it('refuses a wrong password with the real error code', async () => {
    const { signIn } = await import('../auth');
    await expect(signIn('ana@example.com', 'wrong')).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
  });

  it('registers without a name, then names the account, and refuses a taken email', async () => {
    const { register, updateAccountProfile } = await import('../auth');
    const user = await registerConfirmed({ email: 'carlo@example.com', password: 'reviewer123', declaredAge: ADULT });
    // A new account starts with the welcome 40 units (10 points), which it can spend but not send.
    expect(user).toMatchObject({ firstName: '', balanceUnits: 40, sendableUnits: 0 });
    expect((await updateAccountProfile({ firstName: 'Carlo', lastName: 'Diaz' })).firstName).toBe('Carlo');
    await expect(register({ email: 'ANA@example.com', password: 'reviewer123', declaredAge: ADULT })).rejects.toMatchObject({ status: 409, code: 'email_taken' });
    await expect(register({ email: 'nope', password: 'short', declaredAge: ADULT })).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
  });

  it("keeps the account's city: seeded for Ana, empty for a new account, set and changed by PATCH /me, never cleared", async () => {
    const { fetchMe, signIn, updateAccountProfile } = await import('../auth');
    const valenzuela = { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' };
    const batangas = { code: '0401000000', city: 'San Jose', province: 'Batangas', region: 'Region IV-A (CALABARZON)' };

    expect((await signIn('ana@example.com', 'reviewer123')).place).toEqual(valenzuela);

    await registerConfirmed({ email: 'dina@example.com', password: 'reviewer123', declaredAge: ADULT });
    expect((await fetchMe()).place).toBeNull();
    const named = await updateAccountProfile({ firstName: 'Dina', lastName: 'Lim', place: batangas });
    expect(named.place).toEqual(batangas);
    expect((await fetchMe()).place).toEqual(batangas);

    // No place in the request leaves the city alone.
    expect((await updateAccountProfile({ firstName: 'Dina', lastName: 'Lima' })).place).toEqual(batangas);
    // An empty province is stored as null.
    const emptyProvince = await updateAccountProfile({ firstName: 'Dina', lastName: 'Lima', place: { ...valenzuela, province: '' } });
    expect(emptyProvince.place).toEqual(valenzuela);
  });

  it('refuses a place that is null, empty or malformed with 422 on the place field, and saves nothing', async () => {
    const { signIn } = await import('../auth');
    const { requestResult } = await import('../client');
    await signIn('ana@example.com', 'reviewer123');
    const patch = (place: unknown) => requestResult('/me', { method: 'PATCH', body: { first_name: 'Ana', last_name: 'Reyes', place } });
    const valid = { code: '0401000000', city: 'San Jose', province: 'Batangas', region: 'Region IV-A (CALABARZON)' };

    await expect(patch(null)).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    await expect(patch({})).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    await expect(patch('1381600000')).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, code: '123' })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, code: 1381600000 })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, city: '' })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, region: undefined })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, city: 'x'.repeat(101) })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, province: 'x'.repeat(101) })).rejects.toMatchObject({ status: 422 });
    await expect(patch({ ...valid, province: 5 })).rejects.toMatchObject({ status: 422 });

    const { fetchMe } = await import('../auth');
    expect((await fetchMe()).place).toMatchObject({ city: 'Valenzuela City' });
  });

  it("answers Android's Apple web sign-in: a started attempt, then a session for the handoff that matches its verifier", async () => {
    const { redeemAppleWebHandoff, startAppleWebSignIn } = await import('../auth');
    const verifier = 'v'.repeat(43);
    const challenge = encodeBase64(sha256(new TextEncoder().encode(verifier))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const start = await startAppleWebSignIn(challenge, new AbortController().signal);
    expect(start.authorizeUrl.startsWith('https://appleid.apple.com/auth/authorize?')).toBe(true);
    expect(start.state).toMatch(/^[A-Za-z0-9_-]{43}$/);

    await expect(redeemAppleWebHandoff({ state: start.state, handoff: 'H'.repeat(43), codeVerifier: 'wrong'.repeat(9) })).rejects.toMatchObject({ code: 'social_sign_in_failed' });
    // An attempt is spent by the first redeem, right or wrong.
    await expect(redeemAppleWebHandoff({ state: start.state, handoff: 'H'.repeat(43), codeVerifier: verifier })).rejects.toMatchObject({ code: 'apple_sign_in_expired' });

    // A first sign-in makes an account, which needs a birth month and year; without them nothing is created.
    const unconfirmed = await startAppleWebSignIn(challenge, new AbortController().signal);
    await expect(redeemAppleWebHandoff({ state: unconfirmed.state, handoff: 'H'.repeat(43), codeVerifier: verifier })).rejects.toMatchObject({ status: 422, code: 'age_confirmation_required' });

    // The refusal leaves the handoff unspent: the same one works once the age is given.
    const user = await redeemAppleWebHandoff({ state: unconfirmed.state, handoff: 'H'.repeat(43), codeVerifier: verifier, declaredAge: ADULT });
    expect(user).toMatchObject({ email: 'apple.student@example.com', hasApple: true });
  });

  it('charges once per key, and refuses a short balance with 402', async () => {
    const { signIn } = await import('../auth');
    const { chargeExam } = await import('../points');
    await signIn('ana@example.com', 'reviewer123');

    const first = await chargeExam({ idempotencyKey: 'key-1', examName: 'Drill', itemCount: 30 });
    const again = await chargeExam({ idempotencyKey: 'key-1', examName: 'Drill', itemCount: 30 });
    expect(first).toMatchObject({ unitsCharged: 30, balanceUnits: 538, isReplay: false });
    expect(again).toMatchObject({ transactionId: first.transactionId, balanceUnits: 538, isReplay: true });
    // A key seen before is the same charge whatever the body says now: the original name and count, no 409, nothing more taken.
    const changed = await chargeExam({ idempotencyKey: 'key-1', examName: 'Other', itemCount: 55 });
    expect(changed).toMatchObject({ examName: 'Drill', itemCount: 30, unitsCharged: 30, balanceUnits: 538, isReplay: true });

    // A new account has only the 40 welcome units: 50 items is 10 units too many.
    await registerConfirmed({ email: 'empty@example.com', password: 'reviewer123', declaredAge: ADULT });
    await expect(chargeExam({ idempotencyKey: 'key-2', examName: 'Drill', itemCount: 50 })).rejects.toMatchObject({ status: 402, code: 'insufficient_points' });
  });

  it('keeps its data between launches, so a session survives a restart', async () => {
    const { signIn } = await import('../auth');
    await signIn('ana@example.com', 'reviewer123');

    (await import('../mock/mockTransport')).resetMockServer();
    const { fetchMe } = await import('../auth');
    expect((await fetchMe()).firstName).toBe('Ana');
  });

  it("releases the owner's file key for the hand-over code, as the server derives it", async () => {
    const { signIn } = await import('../auth');
    const { confirmHandover, sendHandoverCode } = await import('../handover');
    await signIn('ana@example.com', 'reviewer123');
    const ownerId = '0b0f5d6e-1111-4222-8333-944455556666';

    expect(await sendHandoverCode(ownerId)).toEqual({ isOwnerGone: false, sentTo: 'a•••a@example.com' });
    await expect(confirmHandover({ ownerId, code: '000000', saltBase64: encodeBase64(new Uint8Array(16)) })).rejects.toMatchObject({ code: 'invalid_code' });

    const salt = new Uint8Array(16).fill(2);
    const confirmation = await confirmHandover({ ownerId, code: '123456', saltBase64: encodeBase64(salt) });
    const expected = hkdf(sha256, new Uint8Array(32).fill(7), salt, new TextEncoder().encode(`gradely-reviewer-backup.v1:${ownerId}`), 32);
    expect(confirmation.fileKey).toBe(encodeBase64(expected));
    expect(decodeBase64(confirmation.fileKey ?? '')).toHaveLength(32);
    expect(await sendHandoverCode('gone-owner')).toEqual({ isOwnerGone: true, sentTo: null });
  });

  it('sets the education level through the real client: first free, then a paid change that /me shows, and a retry charged once', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { requestEducationLevel } = await import('../educationLevel');
    await signIn('ana@example.com', 'reviewer123');
    const first = '11111111-1111-4111-8111-111111111111';
    const second = '22222222-2222-4222-8222-222222222222';

    expect(await requestEducationLevel({ level: 'high_school', expectedLevel: null, idempotencyKey: first })).toMatchObject({ outcome: 'first_set', unitsCharged: 0, balanceUnits: 568 });
    const changed = await requestEducationLevel({ level: 'college', expectedLevel: 'high_school', idempotencyKey: second });
    expect(changed).toMatchObject({ level: 'college', outcome: 'changed', unitsCharged: 200, balanceUnits: 368, isReplay: false });
    expect(await fetchMe()).toMatchObject({ educationLevel: 'college', levelChangePoints: 50, balanceUnits: 368 });
    expect(await requestEducationLevel({ level: 'college', expectedLevel: 'high_school', idempotencyKey: second })).toMatchObject({ outcome: 'changed', isReplay: true, chargeId: changed.chargeId, balanceUnits: 368 });
    await expect(requestEducationLevel({ level: 'other', otherText: '', expectedLevel: 'college', idempotencyKey: first })).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
  });

  it('refuses a level request whose expected level is not the account\'s (409 level_changed_elsewhere) and changes nothing', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { requestEducationLevel } = await import('../educationLevel');
    await signIn('ana@example.com', 'reviewer123');
    await requestEducationLevel({ level: 'high_school', expectedLevel: null, idempotencyKey: '33333333-3333-4333-8333-333333333333' });
    // The phone thinks there is no level yet (another phone set one), and again believes a level the account does not have.
    await expect(requestEducationLevel({ level: 'college', expectedLevel: null, idempotencyKey: '44444444-4444-4444-8444-444444444444' })).rejects.toMatchObject({ status: 409, code: 'level_changed_elsewhere' });
    await expect(requestEducationLevel({ level: 'college', expectedLevel: 'elementary', idempotencyKey: '55555555-5555-4555-8555-555555555555' })).rejects.toMatchObject({ status: 409, code: 'level_changed_elsewhere' });
    expect(await fetchMe()).toMatchObject({ educationLevel: 'high_school', balanceUnits: 568 });
    // The right expectation goes through, and an unknown expected value is a 422.
    await expect(requestEducationLevel({ level: 'college', expectedLevel: 'high_school', idempotencyKey: '55555555-5555-4555-8555-555555555555' })).resolves.toMatchObject({ outcome: 'changed' });
    await expect(requestEducationLevel({ level: 'college', expectedLevel: 'nonsense' as never, idempotencyKey: '66666666-6666-4666-8666-666666666666' })).rejects.toMatchObject({ status: 422 });
  });

  it('answers 401 without a token, which the client treats as a refused session', async () => {
    const { fetchMe } = await import('../auth');
    await expect(fetchMe()).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sha256 } from '@noble/hashes/sha2.js';
import { encodeBase64 } from '@/lib/base64';
import { registerConfirmed } from '@/testing/registerConfirmed';

/** A grown-up's birth month and year: 13 and up whatever day the test runs. */
const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };

/** The dummy server's Connected sign-ins, driven through the real client and area files as the app uses them. */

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

const signal = () => new AbortController().signal;
const base64Url = (bytes: Uint8Array) => encodeBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const VERIFIER = 'v'.repeat(43);
const CHALLENGE = base64Url(sha256(new TextEncoder().encode(VERIFIER)));

/** The account Google's dummy sign-in opens, made fresh (an empty one: only the welcome points), then left. */
async function makeGoogleAccount() {
  const { signInWithGoogle } = await import('../auth');
  await signInWithGoogle('google-token', ADULT);
}

describe('linking on the open account', () => {
  it('links Google to a password account, keeps the password, and answers with the same account /me gives', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { linkSignIn, fetchSignInLinks } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');
    expect(await fetchSignInLinks(signal())).toEqual([]);

    const links = await linkSignIn({ provider: 'google', token: 'google-token' }, signal());
    expect(links).toEqual([{ provider: 'google', email: null, linkedAt: null }]);
    expect(await fetchMe()).toMatchObject({ hasGoogle: true, hasPassword: true });
  });

  it('answers 200 again for an identity already on this account', async () => {
    const { signIn } = await import('../auth');
    const { linkSignIn } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');
    await linkSignIn({ provider: 'google', token: 'google-token' }, signal());

    expect(await linkSignIn({ provider: 'google', token: 'google-token' }, signal())).toHaveLength(1);
  });

  it('refuses a provider it does not know, and an empty token, with 422 validation_failed', async () => {
    const { signIn } = await import('../auth');
    const { linkSignIn } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    await expect(linkSignIn({ provider: 'facebook' as never, token: 't' }, signal())).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    await expect(linkSignIn({ provider: 'google', token: '' }, signal())).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
  });

  it('accepts and ignores an Apple authorization code, and refuses one that is not a short string', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { linkSignIn } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    await expect(linkSignIn({ provider: 'apple', token: 'a', authorizationCode: 5 as never }, signal())).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    await expect(linkSignIn({ provider: 'apple', token: 'a', authorizationCode: 'c'.repeat(1025) }, signal())).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    expect(await linkSignIn({ provider: 'apple', token: 'a', authorizationCode: 'apple-code' }, signal())).toEqual([{ provider: 'apple', email: null, linkedAt: null }]);
    expect((await fetchMe(signal())).hasApple).toBe(true);
  });

  it('needs the signed-in session', async () => {
    const { linkSignIn } = await import('../signInLinks');
    await expect(linkSignIn({ provider: 'google', token: 't' }, signal())).rejects.toMatchObject({ status: 401 });
  });

  it('hands out a nonce for the iPhone sheet', async () => {
    const { signIn } = await import('../auth');
    const { fetchAppleNonce } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    expect((await fetchAppleNonce(signal())).nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe('an identity that has its own account', () => {
  it('refuses with can_move false when that account is not empty, and changes nothing', async () => {
    const { signInWithGoogle, signIn, fetchMe } = await import('../auth');
    const { chargeExam } = await import('../points');
    const { linkSignIn } = await import('../signInLinks');
    await signInWithGoogle('google-token', ADULT);
    await chargeExam({ idempotencyKey: 'k1', examName: 'Drill', itemCount: 10 });
    await signIn('ana@example.com', 'reviewer123');

    await expect(linkSignIn({ provider: 'google', token: 'google-token' }, signal())).rejects.toMatchObject({
      status: 409,
      code: 'identity_taken',
      data: { provider: 'google', can_move: false },
    });
    expect(await fetchMe()).toMatchObject({ hasGoogle: false });
    // The other account is still there.
    expect((await signInWithGoogle('google-token')).balanceUnits).toBe(30);
  });

  it('offers a move when that account is empty; keeping both changes nothing, yes deletes it and links here', async () => {
    const { signIn, signInWithGoogle, fetchMe } = await import('../auth');
    const { linkSignIn, moveSignIn } = await import('../signInLinks');
    const { readMoveOffer } = await import('../signInMoveOffer');
    await makeGoogleAccount();
    await signIn('ana@example.com', 'reviewer123');

    const refusal = await linkSignIn({ provider: 'google', token: 'google-token' }, signal()).then(
      () => null,
      (error: { data: unknown }) => error,
    );
    const offer = readMoveOffer(refusal?.data, 'google');
    expect(offer).toMatchObject({ provider: 'google', moveToken: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });
    // Nothing happened yet.
    expect(await fetchMe()).toMatchObject({ hasGoogle: false });

    const links = await moveSignIn(offer!.moveToken, signal());
    expect(links).toEqual([{ provider: 'google', email: null, linkedAt: null }]);
    expect(await fetchMe()).toMatchObject({ email: 'ana@example.com', hasGoogle: true, hasPassword: true });
    // The other account is gone: Google's dummy sign-in now opens Ana's, no new one is made without the age box.
    await expect(signInWithGoogle('google-token')).resolves.toMatchObject({ email: 'ana@example.com' });
  });

  it('a move token works once', async () => {
    const { signIn } = await import('../auth');
    const { linkSignIn, moveSignIn } = await import('../signInLinks');
    const { readMoveOffer } = await import('../signInMoveOffer');
    await makeGoogleAccount();
    await signIn('ana@example.com', 'reviewer123');
    const offer = readMoveOffer(await linkSignIn({ provider: 'google', token: 't' }, signal()).catch((e: { data: unknown }) => e.data), 'google')!;

    await moveSignIn(offer.moveToken, signal());
    await expect(moveSignIn(offer.moveToken, signal())).rejects.toMatchObject({ status: 422, code: 'move_expired' });
  });

  it('a move token works only for the account it was issued to', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { linkSignIn, moveSignIn } = await import('../signInLinks');
    const { readMoveOffer } = await import('../signInMoveOffer');
    await makeGoogleAccount();
    await signIn('ana@example.com', 'reviewer123');
    const offer = readMoveOffer(await linkSignIn({ provider: 'google', token: 't' }, signal()).catch((e: { data: unknown }) => e.data), 'google')!;

    await registerConfirmed({ email: 'carlo@example.com', password: 'reviewer123', declaredAge: ADULT });
    await expect(moveSignIn(offer.moveToken, signal())).rejects.toMatchObject({ status: 422, code: 'move_expired' });
    expect(await fetchMe()).toMatchObject({ email: 'carlo@example.com', hasGoogle: false });
  });

  it('a move token is good for ten minutes only', async () => {
    const { signIn } = await import('../auth');
    const { linkSignIn, moveSignIn } = await import('../signInLinks');
    const { readMoveOffer } = await import('../signInMoveOffer');
    await makeGoogleAccount();
    await signIn('ana@example.com', 'reviewer123');
    const offer = readMoveOffer(await linkSignIn({ provider: 'google', token: 't' }, signal()).catch((e: { data: unknown }) => e.data), 'google')!;

    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    await expect(moveSignIn(offer.moveToken, signal())).rejects.toMatchObject({ code: 'move_expired' });
  });

  it('refuses the confirm with identity_taken when the other account changed after the offer, and deletes nothing', async () => {
    const { signIn, signInWithGoogle, fetchMe } = await import('../auth');
    const { chargeExam } = await import('../points');
    const { linkSignIn, moveSignIn } = await import('../signInLinks');
    const { readMoveOffer } = await import('../signInMoveOffer');
    await makeGoogleAccount();
    await signIn('ana@example.com', 'reviewer123');
    const offer = readMoveOffer(await linkSignIn({ provider: 'google', token: 't' }, signal()).catch((e: { data: unknown }) => e.data), 'google')!;

    // The other account is used before the student says yes.
    await signInWithGoogle('google-token');
    await chargeExam({ idempotencyKey: 'k1', examName: 'Drill', itemCount: 4 });
    await signIn('ana@example.com', 'reviewer123');

    await expect(moveSignIn(offer.moveToken, signal())).rejects.toMatchObject({ status: 409, code: 'identity_taken', data: { can_move: false } });
    expect(await fetchMe()).toMatchObject({ hasGoogle: false });
    expect((await signInWithGoogle('google-token')).balanceUnits).toBe(36);
  });
});

describe("Android's Apple link", () => {
  it('starts in link mode and finishes with the handoff that matches the verifier', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { startAppleWebLink, completeAppleWebLink } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    const start = await startAppleWebLink(CHALLENGE, signal());
    expect(start.authorizeUrl.startsWith('https://appleid.apple.com/auth/authorize?')).toBe(true);
    expect(await completeAppleWebLink({ state: start.state, handoff: 'H'.repeat(43), codeVerifier: VERIFIER })).toEqual([{ provider: 'apple', email: null, linkedAt: null }]);
    expect(await fetchMe()).toMatchObject({ hasApple: true });
  });

  it('spends the attempt on the first try, right or wrong', async () => {
    const { signIn } = await import('../auth');
    const { startAppleWebLink, completeAppleWebLink } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    const start = await startAppleWebLink(CHALLENGE, signal());
    await expect(completeAppleWebLink({ state: start.state, handoff: 'H'.repeat(43), codeVerifier: 'wrong'.repeat(9) })).rejects.toMatchObject({ status: 422, code: 'apple_sign_in_expired' });
    await expect(completeAppleWebLink({ state: start.state, handoff: 'H'.repeat(43), codeVerifier: VERIFIER })).rejects.toMatchObject({ code: 'apple_sign_in_expired' });
  });

  it("the sign-in's complete refuses a link attempt, and the link's complete refuses a sign-in attempt", async () => {
    const { signIn, startAppleWebSignIn, redeemAppleWebHandoff } = await import('../auth');
    const { startAppleWebLink, completeAppleWebLink } = await import('../signInLinks');
    await signIn('ana@example.com', 'reviewer123');

    const link = await startAppleWebLink(CHALLENGE, signal());
    await expect(redeemAppleWebHandoff({ state: link.state, handoff: 'H'.repeat(43), codeVerifier: VERIFIER, declaredAge: ADULT })).rejects.toMatchObject({ status: 422, code: 'apple_sign_in_expired' });

    const signInAttempt = await startAppleWebSignIn(CHALLENGE, signal());
    await expect(completeAppleWebLink({ state: signInAttempt.state, handoff: 'H'.repeat(43), codeVerifier: VERIFIER })).rejects.toMatchObject({ status: 422, code: 'apple_sign_in_expired' });
  });
});

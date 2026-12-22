import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * reviewer-adults-only AC4, R8: Android's first Apple sign-in, over the real trip (waiting record, link back, handoff) and
 * the real request code. Only the browser, the keystore and the wire are stand-ins. One request makes the account: no age
 * step in between, no second visit to Apple's page and no handoff kept for later.
 */

const kept = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  getItemAsync: async (key: string) => kept.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void kept.set(key, value),
  deleteItemAsync: async (key: string) => void kept.delete(key),
}));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(count).fill(7) }));
const openAuthSessionAsync = vi.fn();
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync }));
const finishSignIn = vi.fn(async (user: unknown) => ({ session: { kind: 'onboarding' }, user }));
vi.mock('../../actions', () => ({ finishSignIn: (user: unknown) => finishSignIn(user) }));

const STATE = 's'.repeat(43);
const HANDOFF = 'h'.repeat(43);
const BACK = `gradely-reviewer://auth/apple?handoff=${HANDOFF}&state=${STATE}`;
const USER = {
  id: 'u1', public_id: 'aB3xK9q', email: 'ana@privaterelay.appleid.com', first_name: 'Niña', last_name: 'Peñaflor', is_email_verified: true, has_password: false,
  has_google: false, has_apple: true, balance_units: 40, sendable_units: 0, place: null, is_under_13: false, education_level: null, education_level_other: null, level_change_points: 50,
};

type Sent = { path: string; body: Record<string, unknown> };
let sent: Sent[];
/** What `complete` answers. The refusal is one the server can still give; there is no age one any more. */
let completeAnswer: { status: number; body: unknown };
const signal = () => new AbortController().signal;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  kept.clear();
  sent = [];
  completeAnswer = { status: 200, body: { success: true, message: 'Signed in.', result: { token: 'jwt-1', token_type: 'bearer', expires_in: 3600, user: USER } } };
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'http://api.test/v1');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const path = url.replace('http://api.test/v1', '');
      sent.push({ path, body: JSON.parse(String(init.body)) as Record<string, unknown> });
      const answer = path.endsWith('/complete')
        ? completeAnswer
        : { status: 200, body: { success: true, message: 'Apple sign-in started.', result: { authorize_url: 'https://appleid.apple.com/auth/authorize?client_id=x', state: STATE } } };
      return new Response(JSON.stringify(answer.body), { status: answer.status });
    }),
  );
  openAuthSessionAsync.mockResolvedValue({ type: 'success', url: BACK });
});

describe("Android's first Apple sign-in (AC4)", () => {
  it('opens Apple once and makes the account with one request that carries the state, handoff and verifier only', async () => {
    const { signInWithAppleOnWeb } = await import('../appleWebSignIn');
    const result = await signInWithAppleOnWeb(signal());

    expect(result).toMatchObject({ kind: 'signedIn', signIn: { user: { id: 'u1', firstName: 'Niña', lastName: 'Peñaflor' } } });
    expect(openAuthSessionAsync).toHaveBeenCalledOnce();
    expect(sent.map((request) => request.path)).toEqual(['/auth/social/apple/web', '/auth/social/apple/web/complete']);
    expect(sent[0].body).toEqual({ code_challenge: expect.any(String), code_challenge_method: 'S256' });
    expect(sent[1].body).toEqual({ state: STATE, handoff: HANDOFF, code_verifier: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });
    expect([...kept.keys()]).toEqual(['reviewer.token']);
  });

  it('killed on Apple\'s page: the next launch finishes the same sign-in, even from a record an earlier build wrote with an age in it', async () => {
    kept.set('gradely-reviewer.appleWebSignIn', JSON.stringify({ state: STATE, codeVerifier: 'v'.repeat(43), mode: 'sign_in', createdAt: Date.now(), ageConfirmed: true, birthYear: 2015 }));
    const { finishAppleWebReturn } = await import('../appleWebSignIn');

    expect(await finishAppleWebReturn(BACK, signal())).toMatchObject({ kind: 'signedIn' });
    expect(sent).toEqual([{ path: '/auth/social/apple/web/complete', body: { state: STATE, handoff: HANDOFF, code_verifier: 'v'.repeat(43) } }]);
  });

  it('backing out of Apple\'s page is silent, sends no handoff and keeps nothing', async () => {
    openAuthSessionAsync.mockResolvedValue({ type: 'cancel' });
    const { signInWithAppleOnWeb } = await import('../appleWebSignIn');

    expect(await signInWithAppleOnWeb(signal())).toEqual({ kind: 'cancelled' });
    expect(sent.map((request) => request.path)).toEqual(['/auth/social/apple/web']);
    expect(kept.size).toBe(0);
  });

  it('a refused handoff ends in a sentence, and the next tap starts a fresh trip', async () => {
    completeAnswer = { status: 422, body: { success: false, code: 'apple_sign_in_expired', message: 'Server words.' } };
    const { signInWithAppleOnWeb } = await import('../appleWebSignIn');
    const { APPLE_WEB_MESSAGES } = await import('../appleWebErrors');

    expect(await signInWithAppleOnWeb(signal())).toEqual({ kind: 'failed', message: APPLE_WEB_MESSAGES.expired });
    expect(finishSignIn).not.toHaveBeenCalled();
    await signInWithAppleOnWeb(signal());
    expect(openAuthSessionAsync).toHaveBeenCalledTimes(2);
  });
});

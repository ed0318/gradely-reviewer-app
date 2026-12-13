import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The Connected sign-ins area file: the paths, bodies and field names it sends, and how it reads the account it gets back. */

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

type FetchCall = { path: string; method: string; body: unknown; signal: AbortSignal | null | undefined };
let fetchCalls: FetchCall[] = [];
let nextAnswer: { status: number; body: unknown } = { status: 200, body: { success: true, message: 'OK.' } };

const USER_PAYLOAD = {
  id: 'user-1',
  public_id: 'AnaR7x2',
  email: 'student@example.com',
  first_name: 'Ana',
  last_name: 'Cruz',
  is_email_verified: true,
  has_password: true,
  has_google: false,
  has_apple: false,
  balance_units: 600,
};

const answerWithResult = (result: unknown) => {
  nextAnswer = { status: 200, body: { success: true, message: 'OK.', result } };
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_URL', BASE_URL);
  secureStore.clear();
  secureStore.set('reviewer.token', 'jwt-1');
  fetchCalls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      fetchCalls.push({ path: url.replace(BASE_URL, ''), method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body as string) : undefined, signal: init.signal });
      return new Response(JSON.stringify(nextAnswer.body), { status: nextAnswer.status });
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('linksOf', () => {
  it('lists Apple, then Google, each with no address and no time', async () => {
    const { linksOf } = await import('../signInLinks');
    expect(linksOf({ hasApple: true, hasGoogle: true })).toEqual([
      { provider: 'apple', email: null, linkedAt: null },
      { provider: 'google', email: null, linkedAt: null },
    ]);
    expect(linksOf({ hasApple: false, hasGoogle: true })).toEqual([{ provider: 'google', email: null, linkedAt: null }]);
    expect(linksOf({ hasApple: false, hasGoogle: false })).toEqual([]);
  });
});

describe('reading and changing the links', () => {
  it('reads the list from /me, with the screen\'s signal', async () => {
    answerWithResult({ ...USER_PAYLOAD, has_apple: true });
    const { fetchSignInLinks } = await import('../signInLinks');
    const controller = new AbortController();

    expect(await fetchSignInLinks(controller.signal)).toEqual([{ provider: 'apple', email: null, linkedAt: null }]);
    expect(fetchCalls.map((call) => [call.method, call.path])).toEqual([['GET', '/me']]);
    expect(fetchCalls[0].signal).toBeDefined();
  });

  it('asks for a nonce and sends the provider and its token in snake_case, and Apple\'s authorization code only for Apple', async () => {
    const { fetchAppleNonce, linkSignIn } = await import('../signInLinks');
    const signal = new AbortController().signal;

    answerWithResult({ nonce: 'n'.repeat(43), expires_at: '2026-12-13T10:00:00Z' });
    expect(await fetchAppleNonce(signal)).toEqual({ nonce: 'n'.repeat(43) });

    answerWithResult({ ...USER_PAYLOAD, has_google: true });
    expect(await linkSignIn({ provider: 'google', token: 'google-id-token' }, signal)).toEqual([{ provider: 'google', email: null, linkedAt: null }]);

    expect(fetchCalls.map((call) => [call.method, call.path, call.body])).toEqual([
      ['POST', '/account/sign-ins/apple/nonce', undefined],
      ['POST', '/account/sign-ins', { provider: 'google', id_token: 'google-id-token' }],
    ]);
  });

  it('sends authorization_code beside id_token for Apple, null when there is none, and drops it for Google', async () => {
    const { linkSignIn } = await import('../signInLinks');
    const signal = new AbortController().signal;
    answerWithResult({ ...USER_PAYLOAD, has_apple: true });

    await linkSignIn({ provider: 'apple', token: 'apple-id-token', authorizationCode: 'apple-code' }, signal);
    await linkSignIn({ provider: 'apple', token: 'apple-id-token', authorizationCode: null }, signal);
    await linkSignIn({ provider: 'apple', token: 'apple-id-token' }, signal);
    await linkSignIn({ provider: 'google', token: 'google-id-token', authorizationCode: 'stray' }, signal);

    expect(fetchCalls.map((call) => call.body)).toEqual([
      { provider: 'apple', id_token: 'apple-id-token', authorization_code: 'apple-code' },
      { provider: 'apple', id_token: 'apple-id-token', authorization_code: null },
      { provider: 'apple', id_token: 'apple-id-token', authorization_code: null },
      { provider: 'google', id_token: 'google-id-token' },
    ]);
  });

  it('sends the move token, and reads the updated account', async () => {
    answerWithResult({ ...USER_PAYLOAD, has_google: true, has_apple: true });
    const { moveSignIn } = await import('../signInLinks');

    const links = await moveSignIn('m'.repeat(43), new AbortController().signal);
    expect(links.map((link) => link.provider)).toEqual(['apple', 'google']);
    expect(fetchCalls[0]).toMatchObject({ path: '/account/sign-ins/move', body: { move_token: 'm'.repeat(43) } });
  });

  it("starts Android's Apple link with the code challenge and returns the page address and state", async () => {
    answerWithResult({ authorize_url: 'https://appleid.apple.com/auth/authorize?x=1', state: 's'.repeat(43) });
    const { startAppleWebLink } = await import('../signInLinks');

    expect(await startAppleWebLink('c'.repeat(43), new AbortController().signal)).toEqual({ authorizeUrl: 'https://appleid.apple.com/auth/authorize?x=1', state: 's'.repeat(43) });
    expect(fetchCalls[0]).toMatchObject({ path: '/account/sign-ins/apple/web', body: { code_challenge: 'c'.repeat(43), code_challenge_method: 'S256' } });
  });

  it('sends no cancel of its own on the last Apple call: stopping it halfway would burn the one-time handoff', async () => {
    answerWithResult({ ...USER_PAYLOAD, has_apple: true });
    const { completeAppleWebLink } = await import('../signInLinks');
    const body = { state: 's'.repeat(43), handoff: 'h'.repeat(43), codeVerifier: 'v'.repeat(43) };
    const gone = new AbortController();
    gone.abort();
    // The run passes the screen's signal to every flow; this call must not use it.
    const complete = completeAppleWebLink as (...args: unknown[]) => Promise<unknown>;

    expect(await complete(body, gone.signal)).toEqual([{ provider: 'apple', email: null, linkedAt: null }]);
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0]).toMatchObject({ path: '/account/sign-ins/apple/web/complete', method: 'POST', body: { state: body.state, handoff: body.handoff, code_verifier: body.codeVerifier } });
  });
});

describe('the error body', () => {
  it('keeps the optional data object on the error, as sent', async () => {
    nextAnswer = { status: 409, body: { success: false, code: 'identity_taken', message: 'Taken.', data: { provider: 'google', can_move: true, move_token: 'm'.repeat(43) } } };
    const { linkSignIn } = await import('../signInLinks');

    await expect(linkSignIn({ provider: 'google', token: 't' }, new AbortController().signal)).rejects.toMatchObject({
      status: 409,
      code: 'identity_taken',
      data: { provider: 'google', can_move: true, move_token: 'm'.repeat(43) },
    });
  });

  it('has no data when the server sent none', async () => {
    nextAnswer = { status: 422, body: { success: false, code: 'link_proof_invalid', message: 'No.' } };
    const { linkSignIn } = await import('../signInLinks');

    await expect(linkSignIn({ provider: 'google', token: 't' }, new AbortController().signal)).rejects.toMatchObject({ code: 'link_proof_invalid', data: null });
  });
});

describe('readMoveOffer', () => {
  it('reads an offer, taking the provider from it and falling back to the one tapped', async () => {
    const { readMoveOffer } = await import('../signInMoveOffer');
    expect(readMoveOffer({ provider: 'apple', can_move: true, move_token: 't'.repeat(43) }, 'google')).toEqual({ provider: 'apple', moveToken: 't'.repeat(43) });
    expect(readMoveOffer({ provider: 'x', can_move: true, move_token: 't'.repeat(43) }, 'google')).toEqual({ provider: 'google', moveToken: 't'.repeat(43) });
  });

  it('offers nothing without can_move true and a token', async () => {
    const { readMoveOffer } = await import('../signInMoveOffer');
    for (const data of [{ can_move: false, move_token: 't' }, { can_move: true }, { can_move: true, move_token: '' }, { can_move: 'yes', move_token: 't' }, null, undefined, 'x']) {
      expect(readMoveOffer(data, 'google')).toBeNull();
    }
  });
});

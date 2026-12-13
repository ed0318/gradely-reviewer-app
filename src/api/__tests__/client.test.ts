import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The client against a mocked fetch: unwrapping, the one shared token refresh,
 * and every failure turned into the right typed error.
 */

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

type FetchCall = { path: string; method: string; authorization: string | null; body: unknown };
let fetchCalls: FetchCall[] = [];

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Installs a fetch that records each call and answers with `answer`. */
function mockFetch(answer: (call: FetchCall, init: RequestInit) => Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const headers = init.headers as Record<string, string>;
      const call = {
        path: url.replace(BASE_URL, ''),
        method: init.method ?? 'GET',
        authorization: headers.Authorization ?? null,
        body: init.body ? JSON.parse(init.body as string) : undefined,
      };
      fetchCalls.push(call);
      return answer(call, init);
    }),
  );
}

/** Fresh modules so the config reads the stubbed env and no token or refresh is held over. */
async function loadApi() {
  const client = await import('../client');
  const errors = await import('../errors');
  const session = await import('../session');
  return { ...client, ...errors, ...session };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_URL', `${BASE_URL}/`);
  secureStore.clear();
  secureStore.set(TOKEN_KEY, 'old-token');
  fetchCalls = [];
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the server’s clock', () => {
  it('is read off the Date header of every answer, success or failure, and a missing header is ignored', async () => {
    mockFetch((call) =>
      call.path === '/fail'
        ? new Response(JSON.stringify({ success: false, code: 'server_error' }), { status: 500, headers: { Date: 'Tue, 01 Dec 2026 04:00:00 GMT', 'Content-Type': 'application/json' } })
        : new Response(JSON.stringify({ success: true, message: 'OK.', result: {} }), { status: 200, headers: { Date: 'Mon, 14 Dec 2026 04:00:00 GMT', 'Content-Type': 'application/json' } }),
    );
    const { requestResult } = await loadApi();
    const clock = await import('@/lib/serverClock');
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });
    vi.setSystemTime(Date.UTC(2026, 11, 14, 4, 0, 0) + 3 * 60 * 60 * 1000);

    await requestResult('/anything');
    // The phone runs three hours ahead of what the header says.
    expect(Math.abs(clock.clockSkew() - 3 * 60 * 60 * 1000)).toBeLessThanOrEqual(1000);
    expect(Math.abs(clock.serverNow() - (Date.UTC(2026, 11, 14, 4, 0, 0) + 500))).toBeLessThanOrEqual(1000);
  });

  it('is not moved by an answer with no Date header', async () => {
    mockFetch(() => new Response(JSON.stringify({ success: true, message: 'OK.', result: {} }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const { requestResult } = await loadApi();
    const clock = await import('@/lib/serverClock');
    await requestResult('/anything');
    expect(clock.msSinceServerAnswered()).toBe(Infinity);
  });
});

describe('requests', () => {
  it('sends the token and JSON body, and unwraps result', async () => {
    mockFetch(() => jsonResponse(200, { success: true, message: 'OK.', result: { balance_units: 30 } }));
    const { requestResult } = await loadApi();

    await expect(requestResult('/exams/charge', { method: 'POST', body: { item_count: 30 } })).resolves.toEqual({ balance_units: 30 });
    expect(fetchCalls).toEqual([{ path: '/exams/charge', method: 'POST', authorization: 'Bearer old-token', body: { item_count: 30 } }]);
  });

  it('builds the query string and reads a paged list', async () => {
    mockFetch(() =>
      jsonResponse(200, {
        success: true,
        message: 'OK.',
        results: [{ id: 1 }],
        pagination: { total: 11, per_page: 10, current_page: 2, last_page: 2, from: 11, to: 11 },
      }),
    );
    const { requestList } = await loadApi();

    const page = await requestList('/points/transactions', { query: { page: 2, search: 'bio quiz', empty: '', missing: undefined } });
    expect(fetchCalls[0].path).toBe('/points/transactions?page=2&search=bio%20quiz');
    expect(page).toEqual({
      results: [{ id: 1 }],
      pagination: { total: 11, perPage: 10, currentPage: 2, lastPage: 2, from: 11, to: 11 },
    });
  });

  it('sends no token on a public request', async () => {
    mockFetch(() => jsonResponse(200, { success: true, message: 'OK.', results: [] }));
    const { requestList } = await loadApi();
    await requestList('/products', { isPublic: true });
    expect(fetchCalls[0].authorization).toBeNull();
  });

  it('gives {} for an endpoint with nothing to return', async () => {
    mockFetch(() => jsonResponse(200, { success: true, message: 'Signed out.' }));
    const { requestResult } = await loadApi();
    await expect(requestResult('/auth/logout', { method: 'POST' })).resolves.toEqual({});
  });

  it('refuses to send when no server is configured', async () => {
    vi.stubEnv('EXPO_PUBLIC_API_URL', '');
    mockFetch(() => jsonResponse(200, {}));
    const { requestResult, ApiError } = await loadApi();
    const failure = requestResult('/me');
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ code: 'not_configured' });
    expect(fetchCalls).toEqual([]);
  });
});

describe('token refresh', () => {
  it('refreshes once for several requests that hit a 401, then retries each with the new token', async () => {
    mockFetch(async (call) => {
      // Let every request get out before any answer comes back.
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (call.path === '/auth/refresh') return jsonResponse(200, { success: true, message: 'OK.', result: { token: 'new-token' } });
      if (call.authorization !== 'Bearer new-token') return jsonResponse(401, { success: false, code: 'unauthenticated', message: 'Sign in again.' });
      return jsonResponse(200, { success: true, message: 'OK.', result: { path: call.path } });
    });
    const { requestResult } = await loadApi();

    const answers = await Promise.all([requestResult('/me'), requestResult('/points/transactions'), requestResult('/me')]);
    expect(answers).toEqual([{ path: '/me' }, { path: '/points/transactions' }, { path: '/me' }]);
    const refreshCalls = fetchCalls.filter((call) => call.path === '/auth/refresh');
    expect(refreshCalls).toEqual([{ path: '/auth/refresh', method: 'POST', authorization: 'Bearer old-token', body: undefined }]);
    expect(secureStore.get(TOKEN_KEY)).toBe('new-token');
  });

  it('ends the session when the refresh is refused', async () => {
    mockFetch((call) =>
      call.path === '/auth/refresh'
        ? jsonResponse(401, { success: false, code: 'unauthenticated', message: 'Sign in again.' })
        : jsonResponse(401, { success: false, code: 'unauthenticated', message: 'Sign in again.' }),
    );
    const { requestResult, subscribeToSessionEnd } = await loadApi();
    const sessionEnds: string[] = [];
    const unsubscribe = subscribeToSessionEnd((reason) => sessionEnds.push(reason));

    await expect(requestResult('/me')).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
    expect(sessionEnds).toEqual(['refused']);
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
    // The refused refresh was not followed by a second try of /me.
    expect(fetchCalls.map((call) => call.path)).toEqual(['/me', '/auth/refresh']);
    unsubscribe();
  });

  it('keeps the session when the refresh cannot reach the server', async () => {
    mockFetch((call) => {
      if (call.path === '/auth/refresh') throw new TypeError('Network request failed');
      return jsonResponse(401, { success: false, code: 'unauthenticated', message: 'Sign in again.' });
    });
    const { requestResult, OfflineError, subscribeToSessionEnd } = await loadApi();
    const sessionEnds: string[] = [];
    subscribeToSessionEnd((reason) => sessionEnds.push(reason));

    await expect(requestResult('/me')).rejects.toBeInstanceOf(OfflineError);
    expect(sessionEnds).toEqual([]);
    expect(secureStore.get(TOKEN_KEY)).toBe('old-token');
  });

  it('treats a 5xx from the refresh as no verdict, not a sign-out', async () => {
    mockFetch((call) =>
      call.path === '/auth/refresh'
        ? jsonResponse(503, { success: false, code: 'service_unavailable', message: 'Down.' })
        : jsonResponse(401, { success: false, code: 'unauthenticated', message: 'Sign in again.' }),
    );
    const { requestResult, OfflineError } = await loadApi();
    await expect(requestResult('/me')).rejects.toBeInstanceOf(OfflineError);
    expect(secureStore.get(TOKEN_KEY)).toBe('old-token');
  });

  it('does not refresh on a public 401, such as a wrong password', async () => {
    mockFetch(() => jsonResponse(401, { success: false, code: 'invalid_credentials', message: 'Wrong email or password.' }));
    const { requestResult, subscribeToSessionEnd } = await loadApi();
    const sessionEnds: string[] = [];
    subscribeToSessionEnd((reason) => sessionEnds.push(reason));

    await expect(requestResult('/auth/login', { method: 'POST', body: {}, isPublic: true })).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(fetchCalls.map((call) => call.path)).toEqual(['/auth/login']);
    expect(sessionEnds).toEqual([]);
  });
});

describe('errors', () => {
  it('carries the server code, status and field errors', async () => {
    mockFetch(() =>
      jsonResponse(422, {
        success: false,
        code: 'validation_failed',
        message: 'The email field is required.',
        errors: { email: ['The email field is required.'] },
      }),
    );
    const { requestResult, ApiError } = await loadApi();
    const failure = await requestResult('/auth/register', { method: 'POST', body: {}, isPublic: true }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({
      status: 422,
      code: 'validation_failed',
      message: 'The email field is required.',
      fieldErrors: { email: ['The email field is required.'] },
    });
  });

  it('reports a short balance as insufficient_points', async () => {
    mockFetch(() => jsonResponse(402, { success: false, code: 'insufficient_points', message: 'Not enough points.' }));
    const { requestResult, hasApiErrorCode } = await loadApi();
    const failure = await requestResult('/exams/charge', { method: 'POST', body: {} }).catch((error: unknown) => error);
    expect(hasApiErrorCode(failure, 'insufficient_points')).toBe(true);
  });

  it('turns a body that is not JSON into a server_error', async () => {
    mockFetch(() => new Response('<html>502 Bad Gateway</html>', { status: 502 }));
    const { requestResult } = await loadApi();
    await expect(requestResult('/me')).rejects.toMatchObject({ status: 502, code: 'server_error' });
  });

  it('turns a failed fetch into OfflineError', async () => {
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    const { requestResult, OfflineError } = await loadApi();
    await expect(requestResult('/me')).rejects.toBeInstanceOf(OfflineError);
  });

  it('turns a timeout into OfflineError', async () => {
    mockFetch(
      (_call, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const { requestResult, OfflineError } = await loadApi();
    await expect(requestResult('/me', { timeoutMs: 10 })).rejects.toBeInstanceOf(OfflineError);
  });

  it("turns the caller's abort into RequestCancelledError, not offline", async () => {
    mockFetch(
      (_call, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const { requestResult, RequestCancelledError, isRequestCancelled } = await loadApi();
    const controller = new AbortController();
    const pending = requestResult('/me', { signal: controller.signal }).catch((error: unknown) => error);
    controller.abort();
    const failure = await pending;
    expect(failure).toBeInstanceOf(RequestCancelledError);
    expect(isRequestCancelled(failure)).toBe(true);

    // Already aborted: nothing is sent.
    fetchCalls = [];
    await expect(requestResult('/me', { signal: controller.signal })).rejects.toBeInstanceOf(RequestCancelledError);
    expect(fetchCalls).toEqual([]);
  });
});

describe('the dev [api] line (AC16)', () => {
  const logged = () => vi.mocked(console.log).mock.calls.map((call) => String(call[0])).filter((line) => line.startsWith('[api]'));
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.stubGlobal('__DEV__', true);
  });
  afterEach(() => vi.restoreAllMocks());

  it('prints one line per request, with no token, body or typed search text', async () => {
    mockFetch(() => jsonResponse(200, { success: true, message: 'OK.', results: [{}, {}], pagination: { total: 2, per_page: 10, current_page: 1, last_page: 1, from: 1, to: 2 } }));
    const { requestList } = await loadApi();
    await requestList('/points/transactions', { query: { page: 1, search: 'secret drill' }, method: 'GET' });
    await flush();
    expect(logged()).toHaveLength(1);
    expect(logged()[0]).toMatch(/^\[api\] GET \/points\/transactions\?page=1&search=… 200 \d+ms · 2 rows, page 1\/1$/);
    expect(logged()[0]).not.toContain('old-token');
    expect(logged()[0]).not.toContain('secret');
  });

  it('prints the refusal code for a refused request', async () => {
    mockFetch(() => jsonResponse(402, { success: false, code: 'insufficient_points', message: 'Not enough.' }));
    const { requestResult } = await loadApi();
    await expect(requestResult('/exams/charge', { method: 'POST', body: { item_count: 30 } })).rejects.toBeDefined();
    await flush();
    expect(logged()).toHaveLength(1);
    expect(logged()[0]).toMatch(/^\[api\] POST \/exams\/charge 402 \d+ms · insufficient_points$/);
  });

  it('prints the refresh and the retry as their own lines after a 401', async () => {
    let calls = 0;
    mockFetch((call) => {
      calls += 1;
      if (call.path === '/auth/refresh') return jsonResponse(200, { success: true, message: 'OK.', result: { token: 'new-token' } });
      return calls === 1 ? jsonResponse(401, { success: false, code: 'unauthenticated', message: 'No.' }) : jsonResponse(200, { success: true, message: 'OK.', result: { balance_units: 568 } });
    });
    const { requestResult } = await loadApi();
    await requestResult('/me');
    await flush();
    expect(logged().map((line) => line.replace(/ \d+ms/, ''))).toEqual(['[api] GET /me 401 · unauthenticated', '[api] POST /auth/refresh 200', '[api] GET /me 200 · balance 568u']);
  });

  it('prints a FAILED line when no answer comes, and nothing for a request that never left', async () => {
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    const { requestResult, RequestCancelledError } = await loadApi();
    await expect(requestResult('/me')).rejects.toBeDefined();
    expect(logged()).toHaveLength(1);
    expect(logged()[0]).toMatch(/^\[api\] GET \/me FAILED \d+ms \(unreachable\)$/);

    const controller = new AbortController();
    controller.abort();
    await expect(requestResult('/me', { signal: controller.signal })).rejects.toBeInstanceOf(RequestCancelledError);
    expect(logged()).toHaveLength(1);
  });

  it('prints nothing in a release build', async () => {
    vi.stubGlobal('__DEV__', false);
    mockFetch(() => jsonResponse(200, { success: true, message: 'OK.', result: {} }));
    const { requestResult } = await loadApi();
    await requestResult('/me');
    await flush();
    expect(logged()).toEqual([]);
  });
});

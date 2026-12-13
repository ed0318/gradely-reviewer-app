import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `sendFeedback` against the reviewer-api contract (FINAL decision 5): the failures the screen tells apart. Offline and
 * a timeout throw `OfflineError`; 429 carries Retry-After; 503 and a body that is not JSON are refusals; the caller's
 * abort is a cancellation. A send with a screenshot waits longer before it gives up.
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
const DEVICE = { appVersion: '1.1', build: '12', os: 'Android', osVersion: '16', model: 'Pixel 8' };

type Answer = (init: RequestInit) => Promise<Response>;
let answer: Answer;
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => async () => new Response(JSON.stringify(body), { status, headers });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_URL', BASE_URL);
  secureStore.clear();
  secureStore.set(TOKEN_KEY, 'jwt-1');
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init: RequestInit) => answer(init)),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function load() {
  const { sendFeedback } = await import('../feedback');
  const errors = await import('../errors');
  return { sendFeedback, ...errors };
}

/** A fetch that never answers until its signal aborts, as a stalled connection does. */
const stalled: Answer = (init) =>
  new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });

describe('sendFeedback failures', () => {
  it('no connection: OfflineError (unreachable), so the screen shows the offline note', async () => {
    answer = async () => {
      throw new TypeError('Network request failed');
    };
    const { sendFeedback, OfflineError } = await load();
    const failure = await sendFeedback({ kind: 'problem', message: 'It froze', device: DEVICE }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(OfflineError);
    expect(failure).toMatchObject({ reason: 'unreachable' });
  });

  it('429: too_many_requests with the Retry-After seconds', async () => {
    answer = json(429, { success: false, code: 'too_many_requests', message: 'Too many.' }, { 'Retry-After': '1800' });
    const { sendFeedback, ApiError } = await load();
    const failure = await sendFeedback({ kind: 'idea', message: 'Dark mode', device: DEVICE }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 429, code: 'too_many_requests', retryAfterSeconds: 1800 });
  });

  it('503 from the API: service_unavailable', async () => {
    answer = json(503, { success: false, code: 'service_unavailable', message: 'Could not queue.' });
    const { sendFeedback } = await load();
    await expect(sendFeedback({ kind: 'idea', message: 'Dark mode', device: DEVICE })).rejects.toMatchObject({ status: 503, code: 'service_unavailable' });
  });

  it('503 from the proxy with an HTML page: still a refusal (server_error), not offline', async () => {
    answer = async () => new Response('<html>Service Unavailable</html>', { status: 503 });
    const { sendFeedback, ApiError } = await load();
    const failure = await sendFeedback({ kind: 'idea', message: 'Dark mode', device: DEVICE }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 503, code: 'server_error' });
  });

  it("422 on the screenshot: the server's field message comes through", async () => {
    answer = json(422, { success: false, code: 'validation_failed', message: 'Invalid.', errors: { screenshot: ['That screenshot is too large. Choose a smaller one.'] } });
    const { sendFeedback } = await load();
    await expect(sendFeedback({ kind: 'problem', message: 'See picture', screenshot: 'aGVsbG8=', device: DEVICE })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { screenshot: ['That screenshot is too large. Choose a smaller one.'] },
    });
  });

  it("the caller's abort (screen closed) is a cancellation, not offline", async () => {
    answer = stalled;
    const { sendFeedback, RequestCancelledError } = await load();
    const controller = new AbortController();
    const sending = sendFeedback({ kind: 'idea', message: 'Dark mode', device: DEVICE, signal: controller.signal }).catch((error: unknown) => error);
    await Promise.resolve();
    controller.abort();
    expect(await sending).toBeInstanceOf(RequestCancelledError);
  });
});

describe('sendFeedback timeouts', () => {
  it('without a screenshot: gives up at the usual 30 s, as a timeout', async () => {
    vi.useFakeTimers();
    answer = stalled;
    const { sendFeedback, OfflineError } = await load();
    const sending = sendFeedback({ kind: 'idea', message: 'Dark mode', device: DEVICE }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(30_000);
    const failure = await sending;
    expect(failure).toBeInstanceOf(OfflineError);
    expect(failure).toMatchObject({ reason: 'timeout' });
  });

  it('with a screenshot: still waiting at 30 s, gives up at 60 s', async () => {
    vi.useFakeTimers();
    answer = stalled;
    const { sendFeedback } = await load();
    let settled: unknown = 'pending';
    void sendFeedback({ kind: 'problem', message: 'See picture', screenshot: 'aGVsbG8=', device: DEVICE }).catch((error: unknown) => {
      settled = error;
    });
    await vi.advanceTimersByTimeAsync(30_001);
    expect(settled).toBe('pending');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(settled).toMatchObject({ name: 'OfflineError', reason: 'timeout' });
  });
});

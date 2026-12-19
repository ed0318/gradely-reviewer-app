import { monotonicNow, noteServerDate } from '@/lib/serverClock';
import { API_URL, isApiConfigured, isApiMocked, REQUEST_TIMEOUT_MS } from './config';
import { fetchFromMock } from './mock/mockTransport';
import { reportServerAnswered, reportServerUnreachable } from './connectivity';
import { ApiError, OfflineError, RequestCancelledError, SERVER_ERROR_MESSAGE, type ApiErrorCode, type FieldErrors } from './errors';
import { logApiRequest, logApiResponse, requestClock } from './requestLog';
import { endSession } from './session';
import { readToken, saveToken } from './tokens';

/**
 * The one place the app talks to the reviewer API. Callers use `requestResult`
 * for an object and `requestList` for a list; the area files (auth, points,
 * purchases, handover, appVersion) wrap these with typed functions.
 *
 * It attaches the bearer token, refreshes it once on a 401 (one refresh shared
 * by every request that hit the 401), and turns every failure into a typed
 * error: `OfflineError` when no answer came, `ApiError` with the server's code
 * when it refused, `RequestCancelledError` when the caller aborted.
 */

/**
 * Sent on every request: what this build can do, so the server only asks for it of builds that say they can.
 * `email-verification`: the sign-up code screen. A build without it keeps getting the old sign-up answer.
 */
export const CAPABILITIES_HEADER = 'X-Gradely-Capabilities';
export const APP_CAPABILITIES = 'email-verification';

export type Pagination = {
  total: number;
  perPage: number;
  currentPage: number;
  lastPage: number;
  /** Null on an empty page. */
  from: number | null;
  to: number | null;
};

export type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** No bearer token and no refresh: sign-in, register, password reset, products, app version. */
  isPublic?: boolean;
  /** The caller's abort, e.g. from a `useEffect` cleanup. */
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Extra request headers, such as `Idempotency-Key`. They never replace the ones the client sets (Accept, Content-Type, Authorization). */
  headers?: Record<string, string>;
};

type SuccessEnvelope = {
  success: true;
  message: string;
  result?: unknown;
  results?: unknown[];
  pagination?: { total: number; per_page: number; current_page: number; last_page: number; from: number | null; to: number | null };
};
type ErrorEnvelope = { success: false; code?: ApiErrorCode; message?: string; errors?: FieldErrors; data?: unknown };

/** A single object: the envelope's `result`. An endpoint with nothing to return gives `{}`. */
export async function requestResult<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await sendWithRefresh(path, options);
  return (envelope.result ?? {}) as T;
}

/** A list: the envelope's `results`, and `pagination` when the endpoint pages. */
export async function requestList<T>(path: string, options: RequestOptions = {}): Promise<{ results: T[]; pagination: Pagination | null }> {
  const envelope = await sendWithRefresh(path, options);
  const pagination = envelope.pagination;
  return {
    results: (envelope.results ?? []) as T[],
    pagination: pagination
      ? {
          total: pagination.total,
          perPage: pagination.per_page,
          currentPage: pagination.current_page,
          lastPage: pagination.last_page,
          from: pagination.from,
          to: pagination.to,
        }
      : null,
  };
}

async function sendWithRefresh(path: string, options: RequestOptions): Promise<SuccessEnvelope> {
  if (!isApiConfigured) throw new ApiError(0, 'not_configured', 'No account server is connected yet.');

  const sentToken = options.isPublic ? null : await readToken();
  let response = await sendOnce(path, options, sentToken);

  if (response.status === 401 && !options.isPublic && sentToken) {
    // Another request may already have replaced the token while this one was out.
    const currentToken = await readToken();
    const outcome = currentToken !== null && currentToken !== sentToken ? 'renewed' : await refreshTokenOnce();
    if (outcome === 'unreachable') throw new OfflineError();
    if (outcome === 'renewed') response = await sendOnce(path, options, await readToken());
  }

  return readEnvelope(response, options);
}

async function sendOnce(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { ...options.headers, Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  return fetchLogged(`${path}${buildQueryString(options.query)}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }, options);
}

/** `fetchWithTimeout` plus the server's clock read off the answer and the dev `[api]` line (a no-op in a release build): one line per request that leaves the app. */
async function fetchLogged(pathWithQuery: string, requestInit: RequestInit, options: Pick<RequestOptions, 'signal' | 'timeoutMs'>): Promise<Response> {
  const init: RequestInit = { ...requestInit, headers: { ...(requestInit.headers as Record<string, string> | undefined), [CAPABILITIES_HEADER]: APP_CAPABILITIES } };
  // Already aborted: nothing leaves the app, so there is nothing to log.
  if (options.signal?.aborted) return fetchWithTimeout(pathWithQuery, init, options);
  const method = init.method ?? 'GET';
  const startedAt = requestClock();
  try {
    const sentAt = monotonicNow();
    const response = await fetchWithTimeout(pathWithQuery, init, options);
    // Every answer says what time the server thinks it is: the one clock the app judges time by (`serverClock.ts`).
    noteServerDate(response.headers.get('date'), sentAt, monotonicNow());
    reportServerAnswered();
    void logApiResponse(method, pathWithQuery, response, requestClock() - startedAt);
    return response;
  } catch (error) {
    const reason = error instanceof OfflineError ? error.reason : 'cancelled';
    if (error instanceof OfflineError) reportServerUnreachable();
    logApiRequest(method, pathWithQuery, null, requestClock() - startedAt, reason);
    throw error;
  }
}

/**
 * fetch with the timeout and the caller's abort joined. A timeout or a dropped
 * connection is offline; the caller's own abort is a cancellation.
 */
/** The network, or the dummy server when EXPO_PUBLIC_API_MOCK is on. */
function sendToServer(pathWithQuery: string, init: RequestInit): Promise<Response> {
  return isApiMocked ? fetchFromMock(pathWithQuery, init) : fetch(`${API_URL}${pathWithQuery}`, init);
}

async function fetchWithTimeout(pathWithQuery: string, init: RequestInit, options: Pick<RequestOptions, 'signal' | 'timeoutMs'>): Promise<Response> {
  if (options.signal?.aborted) throw new RequestCancelledError();

  const controller = new AbortController();
  let hasTimedOut = false;
  const timer = setTimeout(() => {
    hasTimedOut = true;
    controller.abort();
  }, options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const abortFromCaller = () => controller.abort();
  options.signal?.addEventListener('abort', abortFromCaller);

  try {
    return await sendToServer(pathWithQuery, { ...init, signal: controller.signal });
  } catch {
    if (options.signal?.aborted) throw new RequestCancelledError();
    throw new OfflineError(hasTimedOut ? 'timeout' : 'unreachable');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

async function readEnvelope(response: Response, options: RequestOptions): Promise<SuccessEnvelope> {
  let envelope: SuccessEnvelope | ErrorEnvelope | null;
  try {
    envelope = (await response.json()) as SuccessEnvelope | ErrorEnvelope;
  } catch {
    // The body was cut off by the caller's abort, or the server sent no JSON at all.
    if (options.signal?.aborted) throw new RequestCancelledError();
    envelope = null;
  }

  if (response.ok && envelope?.success) return envelope;

  const failure = envelope && !envelope.success ? envelope : null;
  if (response.status === 401 && !options.isPublic) {
    // The refresh was refused or there was no token: the session is over.
    await endSession('refused');
  }
  throw new ApiError(
    response.status,
    failure?.code ?? (response.status === 401 ? 'unauthenticated' : 'server_error'),
    failure?.message ?? SERVER_ERROR_MESSAGE,
    failure?.errors ?? null,
    readRetryAfterSeconds(response),
    failure?.data ?? null,
  );
}

/** `Retry-After` as whole seconds (the server sends seconds, not a date); null when absent or not a number. */
function readRetryAfterSeconds(response: Response): number | null {
  const value = response.headers.get('Retry-After');
  if (value === null || !/^\d+$/.test(value.trim())) return null;
  return Number.parseInt(value, 10);
}

export function buildQueryString(query: RequestOptions['query']): string {
  if (!query) return '';
  const parts = Object.entries(query)
    .filter((entry): entry is [string, string | number | boolean] => entry[1] !== undefined && entry[1] !== null && entry[1] !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

/** A new token, the server's refusal (the session is over), or no verdict at all (offline, 5xx). */
export type RefreshOutcome = 'renewed' | 'refused' | 'unreachable';

let refreshing: Promise<RefreshOutcome> | null = null;

/**
 * Trades the current token for a new one, once however many requests ask.
 * The endpoint is public on purpose: an expired token inside the refresh
 * window must reach it. Never throws.
 */
export function refreshTokenOnce(): Promise<RefreshOutcome> {
  if (!refreshing) {
    refreshing = requestNewToken().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function requestNewToken(): Promise<RefreshOutcome> {
  const token = await readToken();
  if (!token || !isApiConfigured) return 'refused';

  let response: Response;
  try {
    response = await fetchLogged(
      '/auth/refresh',
      { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } },
      {},
    );
  } catch {
    return 'unreachable';
  }

  // Only the server saying no ends a session; a 5xx is the server's trouble.
  if (response.status === 401 || response.status === 403) return 'refused';
  const envelope = (await response.json().catch(() => null)) as { success?: boolean; result?: { token?: string } } | null;
  const newToken = envelope?.success ? envelope.result?.token : undefined;
  if (!response.ok || !newToken) return 'unreachable';

  await saveToken(newToken);
  return 'renewed';
}

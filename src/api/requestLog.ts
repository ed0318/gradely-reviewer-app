/**
 * Dev-only: one `[api]` line per request to the reviewer API, in the Metro
 * terminal, the same shape as gradely-app's:
 *
 *   [api] GET /points/transactions?page=1 200 84ms · 10 rows, page 1/3
 *   [api] POST /exams/charge 201 120ms · charged 30u, balance 538u
 *   [api] POST /points/transfers/preview 404 60ms · recipient_not_found
 *   [api] GET /me FAILED 30012ms (timeout)
 *
 * The summary is built from numbers, booleans and the error code only. It never
 * prints a token, an email, a name, the backup key or a request body, and the
 * `search` and `email` values in the query string are replaced by an ellipsis.
 * Every entry point returns at once outside `__DEV__`, so a release build logs nothing.
 */

import { isDevBuild, printDevLine } from '@/devLog/devLogLine';

const HIDDEN_QUERY_KEYS = new Set(['search', 'email']);

/** The path with the values of `search` and `email` replaced, so what a person typed never reaches the log. */
export function hideQueryValues(pathWithQuery: string): string {
  const queryStart = pathWithQuery.indexOf('?');
  if (queryStart === -1) return pathWithQuery;
  const hidden = pathWithQuery
    .slice(queryStart + 1)
    .split('&')
    .map((pair) => {
      const separator = pair.indexOf('=');
      const key = separator === -1 ? pair : pair.slice(0, separator);
      return HIDDEN_QUERY_KEYS.has(decodeKey(key)) && separator !== -1 ? `${key}=…` : pair;
    })
    .join('&');
  return `${pathWithQuery.slice(0, queryStart)}?${hidden}`;
}

function decodeKey(key: string): string {
  try {
    return decodeURIComponent(key);
  } catch {
    return key;
  }
}

type Envelope = {
  success?: boolean;
  code?: unknown;
  result?: unknown;
  results?: unknown;
  pagination?: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWholeNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
/** An error code is a snake_case word; anything else is not safe to print. */
const isErrorCode = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9_]{0,60}$/.test(value);

/**
 * What the answer says, in a few words. A list is its row count and page; an
 * object is the numbers the points screens care about; a refusal is its code.
 * Empty when there is nothing safe to say.
 */
export function summarizeEnvelope(envelope: unknown): string {
  if (!isRecord(envelope)) return '';
  const body = envelope as Envelope;

  if (body.success === false) return isErrorCode(body.code) ? body.code : 'refused';

  if (Array.isArray(body.results)) {
    const rows = body.results.length;
    const pagination = isRecord(body.pagination) ? body.pagination : null;
    const page = pagination && isWholeNumber(pagination.current_page) && isWholeNumber(pagination.last_page) ? `, page ${pagination.current_page}/${pagination.last_page}` : '';
    return `${rows} ${rows === 1 ? 'row' : 'rows'}${page}`;
  }

  if (!isRecord(body.result)) return '';
  const result = body.result;
  const parts: string[] = [];
  if (isWholeNumber(result.units_charged)) parts.push(`charged ${result.units_charged}u`);
  if (isWholeNumber(result.credited_units)) parts.push(`added ${result.credited_units}u`);
  if (isWholeNumber(result.balance_units)) parts.push(`balance ${result.balance_units}u`);
  if (isWholeNumber(result.sendable_units)) parts.push(`sendable ${result.sendable_units}u`);
  if (result.is_replay === true) parts.push('replay');
  return parts.join(', ');
}

/**
 * Prints one line. `status` is null when no answer came (`summary` then says why:
 * `timeout`, `unreachable` or `cancelled`).
 */
export function logApiRequest(method: string, pathWithQuery: string, status: number | null, ms: number, summary: string): void {
  if (!isDevBuild()) return;
  const label = `${method} ${hideQueryValues(pathWithQuery)}`;
  if (status === null) {
    printDevLine('api', `${label} FAILED`, { ms, detail: summary, isDetailInParentheses: true });
    return;
  }
  printDevLine('api', `${label} ${status}`, { ms, detail: summary });
}

/** Reads a copy of the answer's body and prints its line. A body that is not JSON just gets no summary. */
export async function logApiResponse(method: string, pathWithQuery: string, response: Response, ms: number): Promise<void> {
  if (!isDevBuild()) return;
  let summary = '';
  try {
    summary = summarizeEnvelope(await response.clone().json());
  } catch {
    // No JSON (a proxy error page): the status says enough.
  }
  logApiRequest(method, pathWithQuery, response.status, ms, summary);
}

/** The time source for the `ms` figures. */
export const requestClock = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

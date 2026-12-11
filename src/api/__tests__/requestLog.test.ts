import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hideQueryValues, logApiRequest, logApiResponse, summarizeEnvelope } from '../requestLog';

/** The dev `[api]` line (AC16): its shape, what it leaves out, and that a release build prints nothing. */

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
  vi.stubGlobal('__DEV__', true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the [api] line', () => {
  it('prints method, path, status, ms and the summary', () => {
    logApiRequest('GET', '/points/transactions?page=1', 200, 84.4, '10 rows, page 1/3');
    logApiRequest('POST', '/exams/charge', 201, 120, 'charged 30u, balance 538u');
    logApiRequest('POST', '/points/transfers/preview', 404, 60, 'recipient_not_found');
    logApiRequest('GET', '/me', null, 30012, 'timeout');
    expect(lines).toEqual([
      '[api] GET /points/transactions?page=1 200 84ms · 10 rows, page 1/3',
      '[api] POST /exams/charge 201 120ms · charged 30u, balance 538u',
      '[api] POST /points/transfers/preview 404 60ms · recipient_not_found',
      '[api] GET /me FAILED 30012ms (timeout)',
    ]);
  });

  it('AC16: prints nothing in a release build', async () => {
    vi.stubGlobal('__DEV__', false);
    logApiRequest('GET', '/me', 200, 10, 'balance 568u');
    await logApiResponse('GET', '/me', new Response(JSON.stringify({ success: true, result: { balance_units: 568 } })), 10);
    expect(lines).toEqual([]);
  });

  it('prints nothing when __DEV__ does not exist at all', () => {
    vi.stubGlobal('__DEV__', undefined);
    logApiRequest('GET', '/me', 200, 10, '');
    expect(lines).toEqual([]);
  });
});

describe('what the line leaves out', () => {
  it('replaces the search and email values in the query string', () => {
    expect(hideQueryValues('/points/transactions?page=2&search=ben%20cruz&sort=newest')).toBe('/points/transactions?page=2&search=…&sort=newest');
    expect(hideQueryValues('/x?email=ana%40example.com')).toBe('/x?email=…');
    expect(hideQueryValues('/me')).toBe('/me');
    logApiRequest('GET', '/points/transactions?search=drill', 200, 5, '1 row, page 1/1');
    expect(lines[0]).not.toContain('drill');
  });

  it('summarizes a refusal by its code only, never its message', () => {
    expect(summarizeEnvelope({ success: false, code: 'insufficient_points', message: 'Ana, you have 3 points' })).toBe('insufficient_points');
    expect(summarizeEnvelope({ success: false, code: 'Not A Code: ana@example.com', message: 'x' })).toBe('refused');
  });

  it('summarizes an object by its numbers, never its names, tokens or keys', () => {
    const answer = {
      success: true,
      result: { token: 'secret-jwt', backup_key: 'BwcHBwc=', email: 'ana@example.com', first_name: 'Ana', balance_units: 538, sendable_units: 500, units_charged: 30, is_replay: true },
    };
    const summary = summarizeEnvelope(answer);
    expect(summary).toBe('charged 30u, balance 538u, sendable 500u, replay');
    for (const secret of ['secret-jwt', 'BwcHBwc', 'ana@example.com', 'Ana']) expect(summary).not.toContain(secret);
  });

  it('summarizes a list by its row count and page', () => {
    expect(summarizeEnvelope({ success: true, results: [{}, {}, {}], pagination: { current_page: 2, last_page: 3 } })).toBe('3 rows, page 2/3');
    expect(summarizeEnvelope({ success: true, results: [{}] })).toBe('1 row');
    expect(summarizeEnvelope({ success: true, results: [] })).toBe('0 rows');
  });

  it('says nothing for an answer it does not understand', () => {
    expect(summarizeEnvelope(null)).toBe('');
    expect(summarizeEnvelope('<html>')).toBe('');
    expect(summarizeEnvelope({ success: true })).toBe('');
  });

  it('reads a copy of the response, so the caller can still read the body, and survives a body that is not JSON', async () => {
    const response = new Response(JSON.stringify({ success: true, result: { balance_units: 572 } }), { status: 200 });
    await logApiResponse('GET', '/me', response, 12);
    expect(lines).toEqual(['[api] GET /me 200 12ms · balance 572u']);
    expect(await response.json()).toEqual({ success: true, result: { balance_units: 572 } });

    await logApiResponse('GET', '/health', new Response('<html>bad gateway</html>', { status: 502 }), 7);
    expect(lines[1]).toBe('[api] GET /health 502 7ms');
  });
});

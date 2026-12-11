import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeActionFacts, logAction } from '../actionLog';
import { formatDevLine, printDevLine } from '../devLogLine';
import { forgetPrintedScreen, logScreen } from '../screenLog';
import { describeScreen } from '../screenName';
import { logApiRequest } from '@/api/requestLog';

/** The dev `[screen]`, `[action]` and `[api]` lines: one shape, nothing private, and nothing at all in a release build. */

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  forgetPrintedScreen();
  vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
  vi.stubGlobal('__DEV__', true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the shared line', () => {
  it('puts the kind in brackets, then the label, the optional ms and the detail', () => {
    expect(formatDevLine('screen', 'Points')).toBe('[screen] Points');
    expect(formatDevLine('action', 'Send › Check (5 points)')).toBe('[action] Send › Check (5 points)');
    expect(formatDevLine('api', 'GET /products 200', { ms: 41.4 })).toBe('[api] GET /products 200 41ms');
    expect(formatDevLine('api', 'GET /me FAILED', { ms: 30012, detail: 'timeout', isDetailInParentheses: true })).toBe('[api] GET /me FAILED 30012ms (timeout)');
    expect(formatDevLine('api', 'POST /exams/charge 201', { ms: 120, detail: 'charged 30u' })).toBe('[api] POST /exams/charge 201 120ms · charged 30u');
  });

  it('prints the three kinds side by side in order', () => {
    logScreen(['(tabs)', 'points'], '/points');
    logApiRequest('GET', '/products', 200, 41, '');
    logAction('Send › Check', { points: 5 });
    logApiRequest('POST', '/points/transfers/preview', 200, 30, '');
    expect(lines).toEqual(['[screen] Points', '[api] GET /products 200 41ms', '[action] Send › Check (5 points)', '[api] POST /points/transfers/preview 200 30ms']);
  });
});

describe('the [screen] line', () => {
  it('prints once when the router reports the same route again, and again after another route', () => {
    logScreen([], '/');
    logScreen(['(tabs)'], '/');
    logScreen(['(tabs)', 'index'], '/');
    logScreen(['(tabs)', 'topics'], '/topics');
    logScreen(['(tabs)', 'index'], '/');
    expect(lines).toEqual(['[screen] Home', '[screen] Topics', '[screen] Home']);
  });
});

describe('screen names', () => {
  it('names the tabs, with or without the group and index in the segments', () => {
    expect(describeScreen(['(tabs)'], '/')).toBe('Home');
    expect(describeScreen(['(tabs)', 'index'], '/')).toBe('Home');
    expect(describeScreen(['(tabs)', 'points'], '/points')).toBe('Points');
    expect(describeScreen(['(auth)', 'sign-in'], '/sign-in')).toBe('Sign in');
  });

  it('names stacked screens and masks the id', () => {
    expect(describeScreen(['topic', '[id]'], '/topic/9f3c1b2a-77aa-4d1e-8c55-0a1b2c3d4e5f')).toBe('Topic › :id');
    expect(describeScreen(['topic', '[id]', 'import'], '/topic/abc123/import')).toBe('Topic › :id › Import');
    expect(describeScreen(['exam', 'new'], '/exam/new')).toBe('Exams › New exam');
    expect(describeScreen(['exam', '[id]', 'results'], '/exam/abc123/results')).toBe('Exam › :id › Results');
    expect(describeScreen(['points', 'send'], '/points/send')).toBe('Points › Send');
  });

  it('never prints an id or a query from a known screen', () => {
    const name = describeScreen(['(auth)', 'reset-password'], '/reset-password?email=ana%40example.com');
    expect(name).toBe('Reset password');
    expect(describeScreen(['topic', '[id]'], '/topic/ana-cruz-secret-1?search=drill')).not.toMatch(/ana|drill|secret/);
  });

  it('shows the path of an unknown route, with values masked', () => {
    expect(describeScreen(['reports', 'weekly'], '/reports/weekly')).toBe('/reports/weekly');
    expect(describeScreen(['reports', '[id]'], '/reports/42')).toBe('/reports/:id');
    expect(describeScreen([], '/mystery/12345?email=ana%40example.com')).toBe('/mystery/:id');
    expect(describeScreen(['reports', 'Ana Cruz'], '/reports/Ana%20Cruz')).toBe('/reports/:id');
  });
});

describe('action facts', () => {
  it('prints numbers with their unit and flags by name', () => {
    expect(describeActionFacts({ points: 5 })).toBe('5 points');
    expect(describeActionFacts({ points: 1 })).toBe('1 point');
    expect(describeActionFacts({ charge: true, questions: 10 })).toBe('charge, 10 questions');
    expect(describeActionFacts({ isFilterOn: false })).toBe('');
    expect(describeActionFacts(undefined)).toBe('');
  });

  it('drops anything that is not a number or a flag, whatever the caller passed', () => {
    const sneaky = { email: 'ana@example.com', token: 'abc.def.ghi', points: 5, 'ana@example.com': 3, question: 'What is 2 + 2?', nan: Number.NaN } as never;
    logAction('Send › Check', sneaky);
    expect(lines).toEqual(['[action] Send › Check (5 points)']);
    expect(lines.join('')).not.toMatch(/ana|token|abc|2 \+ 2/);
  });

  it('prints just the name when no fact is safe', () => {
    logAction('Account › Sign in', { email: 'ana@example.com' } as never);
    expect(lines).toEqual(['[action] Account › Sign in']);
  });
});

describe('a release build', () => {
  it('prints nothing for screens, actions or the shared sink', () => {
    vi.stubGlobal('__DEV__', false);
    logScreen(['(tabs)', 'points'], '/points');
    logAction('Send › Check', { points: 5 });
    printDevLine('api', 'GET /me 200', { ms: 5 });
    logApiRequest('GET', '/me', 200, 10, 'balance 568u');
    expect(lines).toEqual([]);
  });

  it('prints nothing when __DEV__ does not exist at all', () => {
    vi.stubGlobal('__DEV__', undefined);
    logScreen([], '/');
    logAction('Topic › Create');
    expect(lines).toEqual([]);
  });
});

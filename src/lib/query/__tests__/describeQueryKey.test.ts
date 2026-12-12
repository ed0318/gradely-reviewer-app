import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { describeQueryKey, invalidateQueries, invalidateQueriesExcept, updateQueryData, useLocalQuery, usePagedQuery } = await import('..');

const TYPED = 'maria.santos@example.com';

describe('describeQueryKey', () => {
  it('replaces the values of search and email, at any depth, and leaves the rest', () => {
    expect(describeQueryKey(['points', 'history', { page: 2, sort: 'newest', search: 'Ben Cruz' }])).toBe('["points","history",{"page":2,"sort":"newest","search":"…"}]');
    expect(describeQueryKey(['account', { email: TYPED, nested: { search: 'x', id: 4 } }])).toBe('["account",{"email":"…","nested":{"search":"…","id":4}}]');
    expect(describeQueryKey(['topics', 'list'])).toBe('["topics","list"]');
  });

  it('hides an empty search too, so the log never says whether one was typed', () => {
    expect(describeQueryKey(['topics', { search: '' }])).toBe('["topics",{"search":"…"}]');
  });
});

describe('what the query layer prints', () => {
  let printed: string[];
  beforeEach(() => {
    vi.stubGlobal('__DEV__', true);
    printed = [];
    const keep = (...args: unknown[]) => void printed.push(args.map(String).join(' '));
    vi.spyOn(console, 'log').mockImplementation(keep);
    vi.spyOn(console, 'warn').mockImplementation(keep);
  });
  afterEach(() => {
    cleanupHooks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('never prints a search or an email: answers, in-place updates, stale marks, invalidations, failures', async () => {
    const queryKey = ['topics', 'list', { search: TYPED, email: TYPED }] as const;
    let fail = false;
    const local = renderHook(() =>
      useLocalQuery({ queryKey, queryFn: async () => (fail ? Promise.reject(new Error('boom')) : 7), rereadOnFocus: 'always' }),
    );
    const paged = renderHook(() =>
      usePagedQuery<number>({ queryKey: ['topics', 'paged', { search: TYPED }], pageSize: 5, fetchPage: async () => (fail ? Promise.reject(new Error('boom')) : { items: [1, 2], hasMore: false }) }),
    );
    await settle();
    updateQueryData<number>(['topics', 'list', { search: TYPED }], (value) => value + 1);
    updateQueryData<number>('topics', (value) => value);
    local.blur();
    paged.blur();
    invalidateQueries(['topics', 'list', { search: TYPED }], 'topics');
    invalidateQueriesExcept([['topics', 'paged', { search: TYPED }]], [['topics', 'list', { search: TYPED }]]);
    fail = true;
    local.focus();
    paged.focus();
    await settle();
    expect(local.result.error).toBe('boom');
    expect(paged.result.error).toBe('boom');
    expect(printed.length).toBeGreaterThan(6);
    expect(printed.filter((line) => line.includes('failed'))).toHaveLength(2);
    expect(printed.some((line) => line.includes(TYPED) || line.includes('maria'))).toBe(false);
    expect(printed.some((line) => line.includes('"search":"…"'))).toBe(true);
  });

  it('prints no warning outside __DEV__', async () => {
    vi.stubGlobal('__DEV__', false);
    renderHook(() => useLocalQuery({ queryKey: ['topics', 'list'], queryFn: async () => Promise.reject(new Error('boom')) }));
    renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'paged'], pageSize: 5, fetchPage: async () => Promise.reject(new Error('boom')) }));
    await settle();
    expect(printed).toEqual([]);
  });
});

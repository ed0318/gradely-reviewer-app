import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { useLocalQuery, usePagedQuery, invalidateQueries } = await import('..');

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('the focus rule and a read that is still out', () => {
  it('coming back to the front does not abort a read still out, and asks the rule nothing', async () => {
    const answers = [deferred<number>(), deferred<number>()];
    const signals: AbortSignal[] = [];
    const queryFn = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
      return answers[signals.length - 1].promise;
    });
    const rule = vi.fn(() => true);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['exams', 'upNext'], queryFn, rereadOnFocus: rule }));
    hook.blur();
    hook.focus();
    expect(rule).not.toHaveBeenCalled();
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(signals[0].aborted).toBe(false);
    answers[0].resolve(1);
    await settle();
    expect(hook.result.data).toBe(1);
    // Once the read is done the rule applies again.
    hook.blur();
    hook.focus();
    expect(queryFn).toHaveBeenCalledTimes(2);
    answers[1].resolve(2);
    await settle();
    expect(hook.result.data).toBe(2);
  });

  it('a stale mark still reads again when coming back, even with a read out', async () => {
    const queryFn = vi.fn((_signal: AbortSignal) => deferred<number>().promise);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['exams', 'upNext'], queryFn }));
    hook.blur();
    invalidateQueries('exams');
    hook.focus();
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(queryFn.mock.calls[0][0].aborted).toBe(true);
  });
});

describe('focusGated', () => {
  it('false: a query is in front without any route focus, and an invalidation reads at once', async () => {
    const queryFn = vi.fn(async () => 1);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['tour', 'progress'], queryFn, focusGated: false }));
    await settle();
    hook.blur();
    invalidateQueries('tour');
    await settle();
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it('default: a blurred screen waits for focus', async () => {
    const queryFn = vi.fn(async () => 1);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['tour', 'progress'], queryFn }));
    await settle();
    hook.blur();
    invalidateQueries('tour');
    await settle();
    expect(queryFn).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(queryFn).toHaveBeenCalledTimes(2);
  });
});

describe('usePagedQuery failures', () => {
  const ok = { items: [1, 2, 3], hasMore: true };

  it('a failed first read is an error, not the empty list; retry reads again and clears it', async () => {
    const fetchPage = vi.fn<(request: { offset: number }) => Promise<typeof ok>>().mockRejectedValueOnce(new Error('server said no')).mockResolvedValue(ok);
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 3, fetchPage }));
    await settle();
    expect(hook.result.loading).toBe(false);
    expect(hook.result.rows).toEqual([]);
    expect(hook.result.error).toBe('server said no');
    expect(hook.result.lastFailure).toBe('error');
    hook.result.retry();
    expect(hook.result.error).toBeNull();
    expect(hook.result.lastFailure).toBeNull();
    expect(hook.result.loading).toBe(true);
    await settle();
    expect(hook.result.rows).toEqual([1, 2, 3]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('an offline failure has no message, and a cancelled one is ignored', async () => {
    const fetchPage = vi.fn<() => Promise<typeof ok>>().mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('cancelled'));
    const hook = renderHook(() =>
      usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 3, fetchPage, classifyFailure: (failure) => ((failure as Error).message === 'offline' ? 'offline' : 'cancelled') }),
    );
    await settle();
    expect(hook.result.lastFailure).toBe('offline');
    expect(hook.result.error).toBeNull();
    hook.result.retry();
    await settle();
    expect(hook.result.lastFailure).toBeNull();
  });

  it('two loadMore calls from one render read the offset once', async () => {
    const fetchPage = vi.fn(async ({ offset }: { offset: number }) => ({ items: [offset, offset + 1], hasMore: true }));
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 2, fetchPage }));
    await settle();
    const { loadMore } = hook.result;
    loadMore();
    loadMore();
    await settle();
    expect(fetchPage.mock.calls.map(([request]) => request.offset)).toEqual([0, 2]);
    expect(hook.result.rows).toEqual([0, 1, 2, 3]);
  });

  it('a failed loadMore keeps the rows, and loadMore stays quiet until retry', async () => {
    const fetchPage = vi.fn<(request: { offset: number }) => Promise<typeof ok>>().mockResolvedValueOnce(ok).mockRejectedValueOnce(new Error('later'));
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 3, fetchPage }));
    await settle();
    hook.result.loadMore();
    await settle();
    expect(hook.result.error).toBe('later');
    expect(hook.result.rows).toEqual([1, 2, 3]);
    hook.result.loadMore();
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(2);
    fetchPage.mockResolvedValue(ok);
    hook.result.retry();
    await settle();
    expect(hook.result.error).toBeNull();
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 3 }));
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { useLocalQuery, invalidateQueries, invalidateQueriesExcept, updateQueryData, STALE } = await import('..');

type Read = (signal: AbortSignal) => Promise<number>;

/** A query whose answers are counted and whose signals are kept. */
function countingRead(answer: (call: number) => number = (call) => call) {
  const signals: AbortSignal[] = [];
  const read = vi.fn<Read>(async (signal) => {
    signals.push(signal);
    return answer(signals.length);
  });
  return { read, signals };
}

afterEach(() => cleanupHooks());
beforeEach(() => vi.spyOn(console, 'log').mockImplementation(() => undefined));

describe('L1 keys decide what is read', () => {
  it('reads once on mount, and two hooks with the same key read once each', async () => {
    const { read } = countingRead();
    renderHook(() => useLocalQuery({ queryKey: ['topics', 'list'], queryFn: read }));
    expect(read).toHaveBeenCalledTimes(1);
    renderHook(() => useLocalQuery({ queryKey: ['topics', 'list'], queryFn: read }));
    expect(read).toHaveBeenCalledTimes(2);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('a different key is a separate read, and a changed key reads again', async () => {
    const { read } = countingRead();
    let id = 1;
    const hook = renderHook(() => useLocalQuery({ queryKey: ['topics', 'summary', { id }], queryFn: read }));
    await settle();
    expect(hook.result.data).toBe(1);
    id = 2;
    hook.rerender();
    expect(hook.result.isFetching).toBe(true);
    expect(hook.result.data).toBe(1);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result.data).toBe(2);
    expect(hook.result.isFetching).toBe(false);
  });

  it('holds a query back while it is not enabled', async () => {
    const { read } = countingRead();
    let enabled = false;
    const hook = renderHook(() => useLocalQuery({ queryKey: ['points', 'sheet'], queryFn: read, enabled }));
    await settle();
    expect(read).not.toHaveBeenCalled();
    expect(hook.result.isFetching).toBe(false);
    enabled = true;
    hook.rerender();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('L2 a screen behind does not read', () => {
  it('invalidated while behind: 0 reads until it is focused, then exactly 1', async () => {
    const { read } = countingRead();
    const hook = renderHook(() => useLocalQuery({ queryKey: ['exams', 'list'], queryFn: read }));
    await settle();
    hook.blur();
    invalidateQueries('exams');
    invalidateQueries(['exams', 'list']);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('invalidated on screen: reads at once; a prefix that does not match reads nothing', async () => {
    const { read } = countingRead();
    renderHook(() => useLocalQuery({ queryKey: ['exams', 'list'], queryFn: read }));
    await settle();
    invalidateQueries('topics');
    invalidateQueries(['exams', 'detail']);
    expect(read).toHaveBeenCalledTimes(1);
    invalidateQueries('exams');
    expect(read).toHaveBeenCalledTimes(2);
    invalidateQueries();
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('invalidateQueriesExcept leaves out the queries already brought up to date', async () => {
    const list = countingRead();
    const detail = countingRead();
    renderHook(() => useLocalQuery({ queryKey: ['exams', 'list'], queryFn: list.read }));
    renderHook(() => useLocalQuery({ queryKey: ['exams', 'detail', { id: 1 }], queryFn: detail.read }));
    await settle();
    invalidateQueriesExcept([['exams', 'list']], ['exams']);
    expect(list.read).toHaveBeenCalledTimes(1);
    expect(detail.read).toHaveBeenCalledTimes(2);
  });
});

describe('L3 updateQueryData', () => {
  it('a new value: 0 reads and new data; the same value does nothing', async () => {
    const { read } = countingRead(() => 10);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['study', 'settings'], queryFn: read }));
    await settle();
    const renders = hook.renderCount;
    updateQueryData<number>('study', (value) => value);
    expect(hook.renderCount).toBe(renders);
    updateQueryData<number>(['study', 'settings'], (value) => value + 5);
    expect(hook.result.data).toBe(15);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('STALE reads again at once on screen, and on focus when behind', async () => {
    const { read } = countingRead();
    const hook = renderHook(() => useLocalQuery({ queryKey: ['study', 'today'], queryFn: read }));
    await settle();
    updateQueryData('study', () => STALE);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    hook.blur();
    updateQueryData('study', () => STALE);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('a query with no data yet, or a read still out, is marked stale instead of updated', async () => {
    const first = deferred<number>();
    const read = vi.fn<Read>().mockReturnValueOnce(first.promise).mockResolvedValue(7);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['study', 'settings'], queryFn: read }));
    const updater = vi.fn((value: number) => value + 1);
    updateQueryData<number>('study', updater);
    // The read that predates the save is dropped and read again.
    expect(updater).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledTimes(2);
    first.resolve(1);
    await settle();
    expect(hook.result.data).toBe(7);
  });

  it('screens that are not affected do not render', async () => {
    const { read } = countingRead();
    const hook = renderHook(() => useLocalQuery({ queryKey: ['topics', 'list'], queryFn: read }));
    await settle();
    const renders = hook.renderCount;
    updateQueryData('exams', () => 99);
    invalidateQueries('exams');
    expect(hook.renderCount).toBe(renders);
  });
});

describe('L4 abort and late answers', () => {
  it('a key change, a refetch and unmount abort the signal; a late answer is dropped; nothing is set after unmount', async () => {
    const first = deferred<number>();
    const second = deferred<number>();
    const signals: AbortSignal[] = [];
    const pending = [first, second];
    const read = vi.fn<Read>((signal) => {
      signals.push(signal);
      return (pending.shift() ?? deferred<number>()).promise;
    });
    let id = 1;
    const hook = renderHook(() => useLocalQuery({ queryKey: ['questions', 'detail', { id }], queryFn: read }));
    id = 2;
    hook.rerender();
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
    first.resolve(111);
    await settle();
    expect(hook.result.data).toBeUndefined();
    second.resolve(222);
    await settle();
    expect(hook.result.data).toBe(222);

    hook.result.refetch();
    expect(read).toHaveBeenCalledTimes(3);
    hook.result.refetch();
    expect(signals[2].aborted).toBe(true);
    hook.unmount();
    expect(signals[3].aborted).toBe(true);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('a failure after unmount or after a newer read is not shown', async () => {
    const first = deferred<number>();
    const read = vi.fn<Read>().mockReturnValueOnce(first.promise).mockResolvedValue(5);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hook = renderHook(() => useLocalQuery({ queryKey: ['questions', 'list'], queryFn: read }));
    hook.result.refetch();
    first.reject(new Error('old'));
    await settle();
    expect(hook.result.error).toBeNull();
    expect(hook.result.data).toBe(5);
  });
});

describe('L6 rereadOnFocus', () => {
  async function mountWith(rule?: Parameters<typeof useLocalQuery<number>>[0]['rereadOnFocus']) {
    const counted = countingRead();
    const hook = renderHook(() => useLocalQuery({ queryKey: ['exams', 'upNext'], queryFn: counted.read, rereadOnFocus: rule }));
    await settle();
    return { ...counted, hook };
  }

  it('never (the default): coming back reads nothing; the first focus is the mount read', async () => {
    const { read, hook } = await mountWith();
    expect(read).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('always: each return reads once', async () => {
    const { read, hook } = await mountWith('always');
    expect(read).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('a predicate sees what is held and decides; a stale mark wins over it', async () => {
    const rule = vi.fn(() => false);
    const { read, hook } = await mountWith(rule);
    hook.blur();
    hook.focus();
    await settle();
    expect(rule).toHaveBeenCalledWith(expect.objectContaining({ data: 1, lastFailure: null, now: expect.any(Number), updatedAt: expect.any(Number) }));
    expect(read).toHaveBeenCalledTimes(1);
    rule.mockReturnValue(true);
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    hook.blur();
    invalidateQueries('exams');
    rule.mockClear();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
    expect(rule).not.toHaveBeenCalled();
  });
});

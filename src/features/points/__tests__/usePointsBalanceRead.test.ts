import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The Points tab's read while Earn points is off: the same cases as useAdStatus, against /me.
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const fakes = vi.hoisted(() => ({ applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void, balanceCheckedAt: null as number | null }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: fakes.applyServerBalance, balanceCheckedAt: fakes.balanceCheckedAt }) }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { OfflineError, ApiError, RequestCancelledError } = await import('@/api/errors');
const { fetchMe } = await import('@/api/auth');
const { usePointsBalanceRead } = await import('../hooks/usePointsBalanceRead');

type Me = Awaited<ReturnType<typeof fetchMe>>;
const ME = { balanceUnits: 572, sendableUnits: 568 } as Me;
const me = vi.mocked(fetchMe);

/** Like src/api/client.ts: an aborted request rejects as cancelled. */
function holdUntilAborted(): (signal?: AbortSignal) => Promise<Me> {
  return (signal) => new Promise<Me>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new RequestCancelledError())));
}

afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
  fakes.applyServerBalance = vi.fn();
  fakes.balanceCheckedAt = null;
});

describe('usePointsBalanceRead', () => {
  it('reads /me on focus and applies the balance and the sendable amount, with no ad status', async () => {
    me.mockResolvedValue(ME);
    const hook = renderHook(() => usePointsBalanceRead());
    expect(hook.result.phase).toBe('loading');
    await settle();
    expect(me).toHaveBeenCalledTimes(1);
    expect(fakes.applyServerBalance).toHaveBeenCalledWith(572, 568);
    expect(hook.result.phase).toBe('ready');
    expect(hook.result.status).toBeNull();
  });

  it('AC17: focusing again within 60 s of a server answer reads nothing; after 60 s it reads; pull to refresh always reads', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
    me.mockResolvedValue(ME);
    fakes.balanceCheckedAt = Date.now() - 20_000;
    const hook = renderHook(() => usePointsBalanceRead());
    await settle();
    expect(me).not.toHaveBeenCalled();
    expect(hook.result.phase).toBe('ready');

    hook.blur();
    hook.focus();
    await settle();
    expect(me).not.toHaveBeenCalled();

    void hook.result.refresh();
    await settle();
    expect(me).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 61_000);
    hook.blur();
    hook.focus();
    await settle();
    expect(me).toHaveBeenCalledTimes(2);
  });

  it('a failed pull to refresh keeps its panel when the tab is focused again inside the minute', async () => {
    fakes.balanceCheckedAt = Date.now();
    me.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => usePointsBalanceRead());
    await settle();
    void hook.result.refresh();
    await settle();
    expect(hook.result.phase).toBe('offline');
    hook.blur();
    hook.focus();
    await settle();
    expect(me).toHaveBeenCalledTimes(1);
    expect(hook.result.phase).toBe('offline');
  });

  it('offline and server errors set their phase and apply nothing', async () => {
    me.mockRejectedValueOnce(new OfflineError()).mockRejectedValueOnce(new ApiError(500, 'server_error', 'Server error'));
    const hook = renderHook(() => usePointsBalanceRead());
    await settle();
    expect(hook.result.phase).toBe('offline');
    void hook.result.reread();
    await settle();
    expect(hook.result.phase).toBe('error');
    expect(fakes.applyServerBalance).not.toHaveBeenCalled();
  });

  it('leaving the tab does not cancel the read: its answer is applied, and coming back inside the minute reads nothing', async () => {
    const answer = deferred<Me>();
    me.mockReturnValue(answer.promise);
    const hook = renderHook(() => usePointsBalanceRead());
    const signal = me.mock.calls[0][0];
    hook.blur();
    await settle();
    expect(signal?.aborted).toBe(false);
    answer.resolve(ME);
    await settle();
    expect(fakes.applyServerBalance).toHaveBeenCalledWith(572, 568);
    expect(hook.result.phase).toBe('ready');
    // The provider is mocked, so stand in for it: the server answered just now.
    fakes.balanceCheckedAt = Date.now();
    hook.rerender();
    hook.focus();
    await settle();
    expect(me).toHaveBeenCalledTimes(1);
  });

  it('closing the screen aborts the read and sets no state after unmount', async () => {
    me.mockImplementation(holdUntilAborted());
    const hook = renderHook(() => usePointsBalanceRead());
    const signal = me.mock.calls[0][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
    expect(fakes.applyServerBalance).not.toHaveBeenCalled();
  });

  it('a second read aborts the first, and only the second answers', async () => {
    me.mockImplementationOnce(holdUntilAborted()).mockResolvedValue(ME);
    const hook = renderHook(() => usePointsBalanceRead());
    const firstSignal = me.mock.calls[0][0];
    void hook.result.reread();
    expect(firstSignal?.aborted).toBe(true);
    await settle();
    expect(hook.result.phase).toBe('ready');
    expect(fakes.applyServerBalance).toHaveBeenCalledTimes(1);
  });

  it('pull to refresh shows the spinner, then clears it', async () => {
    me.mockResolvedValue(ME);
    const hook = renderHook(() => usePointsBalanceRead());
    await settle();
    void hook.result.refresh();
    expect(hook.result.isRefreshing).toBe(true);
    await settle();
    expect(hook.result.isRefreshing).toBe(false);
  });

  it('closing the screen during a refresh aborts it and sets no state afterwards', async () => {
    me.mockResolvedValueOnce(ME).mockImplementation(holdUntilAborted());
    const hook = renderHook(() => usePointsBalanceRead());
    await settle();
    void hook.result.refresh();
    const signal = me.mock.calls[1][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

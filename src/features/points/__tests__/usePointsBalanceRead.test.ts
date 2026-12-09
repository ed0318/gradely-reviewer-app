import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The Points tab's read while Earn points is off: the same cases as useAdStatus, against /me.
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const fakes = vi.hoisted(() => ({ applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: fakes.applyServerBalance }) }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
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

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  fakes.applyServerBalance = vi.fn();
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

  it('losing focus aborts the read in flight and sets nothing; coming back reads again', async () => {
    me.mockImplementationOnce(holdUntilAborted()).mockResolvedValue(ME);
    const hook = renderHook(() => usePointsBalanceRead());
    const signal = me.mock.calls[0][0];
    hook.blur();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.result.phase).toBe('loading');
    expect(fakes.applyServerBalance).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(me).toHaveBeenCalledTimes(2);
    expect(hook.result.phase).toBe('ready');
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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pagination } from '@/api/client';
import type { PointTransaction } from '@/api/points';

vi.mock('@/features/notices/pointNotices', () => ({ notePointEvents: vi.fn(async () => undefined) }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/api/points', () => ({ listPointTransactions: vi.fn() }));
const fakes = vi.hoisted(() => ({ balanceUnits: 568 as number | null }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: fakes.balanceUnits }) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { OfflineError, RequestCancelledError } = await import('@/api/errors');
const { listPointTransactions } = await import('@/api/points');
const { usePointsHistory } = await import('../hooks/usePointsHistory');

const list = vi.mocked(listPointTransactions);

const ROW: PointTransaction = { id: 1, type: 'transfer_out', units: -200, balanceAfterUnits: 368, examName: null, itemCount: null, counterpartyName: 'Ben C.', refundedPurchaseUnits: null, createdAt: '2026-12-07T05:00:00Z' };
const page = (currentPage: number, total = 25): Pagination => ({ total, perPage: 10, currentPage, lastPage: Math.ceil(total / 10), from: (currentPage - 1) * 10 + 1, to: Math.min(total, currentPage * 10) });

/** Like src/api/client.ts: an aborted request rejects as cancelled. */
function answerWith(transactions: PointTransaction[], pagination: Pagination | null) {
  list.mockImplementation(
    ({ signal }) =>
      new Promise((resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new RequestCancelledError()));
        queueMicrotask(() => {
          if (!signal?.aborted) resolve({ transactions, pagination });
        });
      }),
  );
}

afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
  fakes.balanceUnits = 568;
});

describe('usePointsHistory', () => {
  it('loads the first page newest first, with the count', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, sort: 'newest', search: '' }));
    expect(hook.result.status).toBe('ready');
    expect(hook.result.rows[0].title).toContain('Ben C.');
    expect(hook.result.countText).toBe('25 entries');
    expect(hook.result.isFetching).toBe(false);
  });

  it('shows the empty state only once a page came back with nothing', async () => {
    answerWith([], page(1, 0));
    const hook = renderHook(() => usePointsHistory());
    expect(hook.result.isEmpty).toBe(false);
    await settle();
    expect(hook.result.isEmpty).toBe(true);
  });

  it('keeps the previous rows marked as fetching while the next page loads, and never goes below page 1', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    hook.result.goToNext();
    expect(hook.result.isFetching).toBe(true);
    expect(hook.result.rows).toHaveLength(1);
    await settle();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    hook.result.goToPrevious();
    hook.result.goToPrevious();
    await settle();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
  });

  it('starts again at page 1 when the sort flips (the sort button beside the search)', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    hook.result.goToNext();
    await settle();
    hook.result.setSort('oldest');
    await settle();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, sort: 'oldest' }));
    expect(hook.result.sort).toBe('oldest');
  });

  it('searches 350 ms after typing stops, trimmed, aborting the request it replaces (AC28)', async () => {
    vi.useFakeTimers();
    answerWith([ROW], page(1, 1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    hook.result.setSearchText('Be');
    hook.result.setSearchText(' Ben ');
    await vi.advanceTimersByTimeAsync(349);
    expect(list).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Ben', page: 1 }));
    expect(list).toHaveBeenCalledTimes(2);
    await settle();
    expect(hook.result.isFiltered).toBe(true);
    expect(hook.result.countText).toBe('1 found');
  });

  it('shows offline, and Retry loads again', async () => {
    list.mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    expect(hook.result.status).toBe('offline');
    answerWith([ROW], page(1));
    hook.result.retry();
    // The offline panel stays up, its button busy, while the request runs.
    expect(hook.result.status).toBe('offline');
    expect(hook.result.retryPhase).toBe('retrying');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('a Retry that is still offline keeps the message and reports it failed again', async () => {
    list.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    expect(hook.result.retryPhase).toBe('idle');
    hook.result.retry();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('offline');
    expect(hook.result.retryPhase).toBe('failedAgain');
  });

  it('AC17: coming back to the front reloads only when the balance changed since the page loaded', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    expect(list).toHaveBeenCalledTimes(1);

    // Same balance: nothing new to show.
    hook.blur();
    hook.focus();
    await settle();
    expect(list).toHaveBeenCalledTimes(1);

    // A purchase or a charge happened elsewhere: the next return reloads, once.
    fakes.balanceUnits = 668;
    hook.rerender();
    hook.blur();
    hook.focus();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    hook.blur();
    hook.focus();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('a balance change while the screen stays in front does not reload by itself', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    fakes.balanceUnits = 668;
    hook.rerender();
    await settle();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('ends the pull-to-refresh spinner when the reload lands', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    hook.result.refresh();
    expect(hook.result.isRefreshing).toBe(true);
    await settle();
    expect(hook.result.isRefreshing).toBe(false);
  });

  it('aborts the request and sets nothing when the screen closes', async () => {
    answerWith([ROW], page(1));
    const hook = renderHook(() => usePointsHistory());
    const { signal } = list.mock.calls[0][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });
  it('Try again, then the screen closes before the answer: the request is aborted and nothing is set', async () => {
    list.mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    answerWith([ROW], page(1));
    hook.result.retry();
    const { signal } = list.mock.calls[1][0];
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('Try again tapped twice quickly: the first request is aborted and only one answer lands', async () => {
    list.mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    answerWith([ROW], page(1));
    hook.result.retry();
    hook.result.retry();
    expect(list).toHaveBeenCalledTimes(3);
    expect(list.mock.calls[1][0].signal?.aborted).toBe(true);
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('fails again, then the next Try again works: the "still" note goes away', async () => {
    list.mockRejectedValueOnce(new OfflineError()).mockRejectedValueOnce(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    hook.result.retry();
    await settle();
    expect(hook.result.retryPhase).toBe('failedAgain');
    answerWith([ROW], page(1));
    hook.result.retry();
    expect(hook.result.retryPhase).toBe('retrying');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.retryPhase).toBe('idle');
  });

  it('a server error on Try again is "failed again" with the error status, not offline', async () => {
    list.mockRejectedValue(new Error('500'));
    const hook = renderHook(() => usePointsHistory());
    await settle();
    expect(hook.result.status).toBe('error');
    hook.result.retry();
    await settle();
    expect(hook.result.status).toBe('error');
    expect(hook.result.retryPhase).toBe('failedAgain');
  });

  it('a reload nobody asked for (coming back to the screen) that fails is not "failed again"', async () => {
    list.mockRejectedValue(new OfflineError());
    const hook = renderHook(() => usePointsHistory());
    await settle();
    fakes.balanceUnits = 668;
    hook.rerender();
    hook.blur();
    hook.focus();
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('offline');
    expect(hook.result.retryPhase).toBe('idle');
  });
});

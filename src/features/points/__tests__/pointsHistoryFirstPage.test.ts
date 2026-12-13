import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pagination } from '@/api/client';
import type { PointTransaction } from '@/api/points';

vi.mock('@/features/notices/pointNotices', () => ({ notePointEvents: vi.fn(async () => undefined) }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/api/points', () => ({ listPointTransactions: vi.fn() }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 568 }) }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { listPointTransactions } = await import('@/api/points');
const { logAction } = await import('@/devLog/actionLog');
const { usePointsHistory } = await import('../hooks/usePointsHistory');

const list = vi.mocked(listPointTransactions);
const ROW: PointTransaction = { id: 1, type: 'transfer_out', units: -200, balanceAfterUnits: 368, examName: null, itemCount: null, counterpartyName: 'Ben C.', refundedPurchaseUnits: null, createdAt: '2026-12-07T05:00:00Z' };
const pagination = (currentPage: number): Pagination => ({ total: 40, perPage: 10, currentPage, lastPage: 4, from: (currentPage - 1) * 10 + 1, to: currentPage * 10 });

/** Every request, in order: what the server was asked, not just the last. */
const asked = () => list.mock.calls.map(([params]) => ({ page: params.page, sort: params.sort, search: params.search }));

async function openPageTwo() {
  const hook = renderHook(() => usePointsHistory());
  await settle();
  hook.result.goToNext();
  await settle();
  expect(asked()).toEqual([
    { page: 1, sort: 'newest', search: '' },
    { page: 2, sort: 'newest', search: '' },
  ]);
  return hook;
}

afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
  list.mockImplementation(async ({ page }) => ({ transactions: [ROW], pagination: pagination(page ?? 1) }));
});

describe('usePointsHistory after page 1', () => {
  it('a new sort from page 2 asks for page 1 of the new order, never page 2 of it', async () => {
    const hook = await openPageTwo();
    hook.result.setSort('oldest');
    await settle();
    expect(asked().slice(2)).toEqual([{ page: 1, sort: 'oldest', search: '' }]);
    expect(logAction).toHaveBeenCalledWith('History › Sort oldest');
  });

  it('a new search from page 2 asks for page 1 of the search, never page 2 of it', async () => {
    vi.useFakeTimers();
    const hook = await openPageTwo();
    hook.result.setSearchText(' Ben ');
    await vi.advanceTimersByTimeAsync(350);
    await settle();
    expect(asked().slice(2)).toEqual([{ page: 1, sort: 'newest', search: 'Ben' }]);
    expect(logAction).toHaveBeenCalledWith('History › Search', { isFilterOn: true });
  });
});

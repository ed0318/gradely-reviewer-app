import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointTransaction } from '@/api/points';

/** The read right after setup: hands the first page of history to Notifications, and never fails setup. */

const listPointTransactions = vi.fn();
vi.mock('@/api/points', () => ({ listPointTransactions: (query: unknown) => listPointTransactions(query) }));
const notePointEvents = vi.fn();
vi.mock('@/features/notices/pointNotices', () => ({ notePointEvents: (events: unknown, context: unknown) => notePointEvents(events, context) }));

const { OfflineError } = await import('@/api/errors');
const { noteWelcomePoints } = await import('../noteWelcomePoints');

const WELCOME: PointTransaction = { id: 1, type: 'welcome_bonus', units: 400, balanceAfterUnits: 400, examName: null, itemCount: null, counterpartyName: null, refundedPurchaseUnits: null, createdAt: '2026-12-19T01:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  notePointEvents.mockResolvedValue(undefined);
});

describe('noteWelcomePoints', () => {
  it('reads page 1 and hands it over unrung, with the history not empty', async () => {
    listPointTransactions.mockResolvedValue({ transactions: [WELCOME], pagination: { total: 1 } });
    await noteWelcomePoints();
    expect(listPointTransactions).toHaveBeenCalledWith({ page: 1 });
    expect(notePointEvents).toHaveBeenCalledWith([WELCOME], { isOnShowingScreen: true, isHistoryEmpty: false });
  });

  it('tells Notifications when the whole history is empty', async () => {
    listPointTransactions.mockResolvedValue({ transactions: [], pagination: { total: 0 } });
    await noteWelcomePoints();
    expect(notePointEvents).toHaveBeenCalledWith([], { isOnShowingScreen: true, isHistoryEmpty: true });
  });

  it('offline: skips quietly and notes nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    listPointTransactions.mockRejectedValue(new OfflineError());
    await expect(noteWelcomePoints()).resolves.toBeUndefined();
    expect(notePointEvents).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('any other failure is logged and never thrown', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    listPointTransactions.mockResolvedValue({ transactions: [WELCOME], pagination: null });
    notePointEvents.mockRejectedValue(new Error('disk full'));
    await expect(noteWelcomePoints()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

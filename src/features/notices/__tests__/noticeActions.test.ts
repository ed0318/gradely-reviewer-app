import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointTransaction } from '@/api/points';
import { listRungNotices, countNewNotices, logNotices, readPointsNoticeWatermark, savePointsNoticeWatermark } from '@/db/repositories/notices';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * The Notifications log on one real SQLite database: points updates found in history (AC16, AC17, AC17b), the bell
 * and the dot (AC3, AC8), and Clear all (AC6) with no way back for what it cleared.
 */

const state = vi.hoisted(() => ({ database: null as unknown, now: 1_800_000_000_000 }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/lib/serverClock', () => ({ serverNow: () => state.now }));
vi.mock('@/lib/query/queryInvalidation', () => ({ invalidateQueries: vi.fn(), updateQueryData: vi.fn() }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('expo-notifications', () => ({ dismissAllNotificationsAsync: vi.fn(async () => undefined) }));
vi.mock('@/notifications/pointsActivityNotification', () => ({ ringPointsActivity: vi.fn(async () => undefined) }));

const Notifications = await import('expo-notifications');
const { ringPointsActivity } = await import('@/notifications/pointsActivityNotification');
const { invalidateQueries, updateQueryData } = await import('@/lib/query/queryInvalidation');
const { notePointEvents } = await import('../pointNotices');
const { clearAllNotices, markAllNoticesSeen, markNoticeOpened } = await import('../actions');
const { writeNotices } = await import('../noticeLog');

let database: TestDatabase;
beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
  state.now = 1_800_000_000_000;
  vi.clearAllMocks();
});

const received = (id: number): PointTransaction => ({
  id,
  type: 'transfer_in',
  units: 200,
  balanceAfterUnits: 200,
  examName: null,
  itemCount: null,
  counterpartyName: 'Ben C.',
  refundedPurchaseUnits: null,
  createdAt: new Date(state.now - 60_000).toISOString(),
});
const listAll = () => listRungNotices(database, state.now + 5_000, '');

describe('notePointEvents', () => {
  it('AC17: the first look only sets the watermark: no rows, no ring', async () => {
    await notePointEvents([received(500)], { isOnShowingScreen: false });
    expect(await readPointsNoticeWatermark(database)).toBe(500);
    expect(await listAll()).toEqual([]);
    expect(ringPointsActivity).not.toHaveBeenCalled();
  });

  it('AC16: a new transfer is logged unread, counted by the bell, and found once only', async () => {
    await savePointsNoticeWatermark(database, 500);
    await notePointEvents([received(512)], { isOnShowingScreen: true });
    expect((await listAll()).map((row) => [row.id, row.isRead])).toEqual([['points:512', false]]);
    expect(await countNewNotices(database, state.now + 5_000)).toBe(1);
    expect(await readPointsNoticeWatermark(database)).toBe(512);
    await notePointEvents([received(512)], { isOnShowingScreen: true });
    expect(await listAll()).toHaveLength(1);
    expect(invalidateQueries).toHaveBeenCalledTimes(1);
  });

  it('AC17b: rings once when the person has left the history screen, never while looking at it', async () => {
    await savePointsNoticeWatermark(database, 500);
    await notePointEvents([received(510)], { isOnShowingScreen: true });
    expect(ringPointsActivity).not.toHaveBeenCalled();
    await notePointEvents([received(511)], { isOnShowingScreen: false });
    expect(ringPointsActivity).toHaveBeenCalledTimes(1);
    expect(vi.mocked(ringPointsActivity).mock.calls[0][0].map((notice) => notice.id)).toEqual(['points:511']);
    await notePointEvents([received(511)], { isOnShowingScreen: false });
    expect(ringPointsActivity).toHaveBeenCalledTimes(1);
  });

  it('a phone whose history is empty starts from zero, so its first transfer is new', async () => {
    await notePointEvents([], { isOnShowingScreen: true, isHistoryEmpty: true });
    expect(await readPointsNoticeWatermark(database)).toBe(0);
    await notePointEvents([received(1)], { isOnShowingScreen: true });
    expect(await listAll()).toHaveLength(1);
  });
});

describe('opening, tapping and clearing', () => {
  it('AC3: opening the list zeroes the bell and keeps every dot; AC8: a tap clears one dot', async () => {
    await writeNotices([{ id: 'study:a', kind: 'study', title: 'Time to study', body: 'b', url: '/(tabs)', fireAt: state.now - 1_000, readAt: null }]);
    expect(await countNewNotices(database, state.now + 5_000)).toBe(1);
    await markAllNoticesSeen();
    expect(await countNewNotices(database, state.now + 5_000)).toBe(0);
    expect(updateQueryData).toHaveBeenCalledWith(expect.anything(), expect.any(Function));
    expect((await listAll())[0].isRead).toBe(false);
    await markNoticeOpened('study:a');
    expect((await listAll())[0].isRead).toBe(true);
  });

  it('AC6: Clear all empties what rang, keeps what is still to come, clears the tray, and the watermark keeps points updates from returning', async () => {
    await savePointsNoticeWatermark(database, 500);
    await notePointEvents([received(512)], { isOnShowingScreen: true });
    await logNotices(database, [{ id: 'study:next', kind: 'study', title: 't', body: 'b', url: '/(tabs)', fireAt: state.now + 3_600_000, readAt: null }], state.now);
    await clearAllNotices();
    expect(await listAll()).toEqual([]);
    expect(await countNewNotices(database, state.now + 5_000)).toBe(0);
    expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(await listRungNotices(database, state.now + 7_200_000, '')).toHaveLength(1);
    await notePointEvents([received(512)], { isOnShowingScreen: true });
    expect(await listAll()).toEqual([]);
  });

  it('AC5: search matches title or body, and % and _ are literal', async () => {
    await logNotices(
      database,
      [
        { id: 'a', kind: 'exam', title: 'Time to review', body: 'Science quiz starts now · 10 items', url: '/x', fireAt: state.now - 2_000, readAt: null },
        { id: 'b', kind: 'points_received', title: 'Points received', body: '100% sure sent you 5 points.', url: '/points/history', fireAt: state.now - 1_000, readAt: null },
      ],
      state.now,
    );
    expect((await listRungNotices(database, state.now, 'SCIENCE')).map((row) => row.id)).toEqual(['a']);
    expect((await listRungNotices(database, state.now, '%')).map((row) => row.id)).toEqual(['b']);
    expect(await listRungNotices(database, state.now, '_')).toEqual([]);
  });
});

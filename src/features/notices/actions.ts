import * as Notifications from 'expo-notifications';
import { queueWrite } from '@/db/client';
import type { NoticeRecord } from '@/db/records';
import { clearRungNotices, markNoticeRead, markNoticesSeen } from '@/db/repositories/notices';
import { logAction } from '@/devLog/actionLog';
import { updateQueryData } from '@/lib/query/queryInvalidation';
import { noticesQueryKeys } from './noticesQueryKeys';
import { RUNG_GRACE_MS } from './queries';
import { serverNow } from '@/lib/serverClock';

/**
 * What a person (or the phone) does to the Notifications log. Each save writes SQLite through the write
 * queue, then puts its result straight into the screens that hold the list or the bell's count
 * (`updateQueryData`), so nothing is read again. Logging a new row (`noticeLog.ts`) can change any list,
 * so it marks every notices query stale instead.
 */

/** The list was opened: the bell's count starts again from zero, with no read. Every row keeps its dot. Rows within the grace of ringing count as shown. */
export async function markAllNoticesSeen(): Promise<void> {
  const hasMoved = await queueWrite((database) => markNoticesSeen(database, serverNow() + RUNG_GRACE_MS));
  if (hasMoved) updateQueryData<number>(noticesQueryKeys.count, () => 0);
}

/** A notice was tapped, in the list or on the phone. Its dot goes with no read. */
export async function markNoticeOpened(noticeId: string): Promise<void> {
  const wasUnread = await queueWrite((database) => markNoticeRead(database, noticeId, serverNow()));
  if (!wasUnread) return;
  updateQueryData<NoticeRecord[]>(noticesQueryKeys.anyList, (rows) =>
    rows.some((row) => row.id === noticeId && !row.isRead) ? rows.map((row) => (row.id === noticeId ? { ...row, isRead: true } : row)) : rows,
  );
}

/** Clear all: the list empties, the phone's tray too, the bell goes to 0. What is still to come is kept. */
export async function clearAllNotices(): Promise<void> {
  logAction('Notifications › Clear all');
  // The list shown may be a search; every row that has rung goes, so every held list is emptied.
  await queueWrite((database) => clearRungNotices(database, serverNow() + RUNG_GRACE_MS));
  updateQueryData<NoticeRecord[]>(noticesQueryKeys.anyList, () => []);
  updateQueryData<number>(noticesQueryKeys.count, () => 0);
  await Notifications.dismissAllNotificationsAsync().catch((error: unknown) => console.warn('[reviewer] could not clear the tray', error));
}

import type { SQLiteDatabase } from 'expo-sqlite';
import type { NewNotice } from '@/db/records';
import { deleteFutureNotices, logNotices } from '@/db/repositories/notices';
import { examNoticeIdFor } from './noticePlan';

/**
 * The exam reminders' side of the Notifications log. Both run inside the caller's write (the one that saves
 * or forgets the attempt's notification id), so the log and the attempt never disagree.
 */

/** A reminder was set: its row is logged, replacing the row of the notification it took the place of. */
export async function recordExamNotice(database: SQLiteDatabase, notice: NewNotice | null, replacedNotificationId: string | null, now: number): Promise<void> {
  if (replacedNotificationId) await deleteFutureNotices(database, now, { ids: [examNoticeIdFor(replacedNotificationId)] });
  if (notice) await logNotices(database, [notice], now);
}

/** An exam was deleted: the reminders still to come go; those that rang stay as history. */
export async function forgetExamNotices(database: SQLiteDatabase, notificationIds: readonly string[], now: number): Promise<void> {
  await deleteFutureNotices(database, now, { ids: notificationIds.map(examNoticeIdFor) });
}

import { openDatabase } from '@/db/client';
import type { NoticeRecord } from '@/db/records';
import { countNewNotices, listRungNotices } from '@/db/repositories/notices';
import { serverNow } from '@/lib/serverClock';

/**
 * The reads behind the bell and the Notifications list: SQLite only, so they work offline. Keys are in
 * `noticesQueryKeys.ts`. The phone's own clock decides what has rung, as it does for the reminders themselves.
 */

/** "Has rung" allows a few seconds: the app recounts the moment a reminder arrives, so one that has just rung must not look a moment away. */
export const RUNG_GRACE_MS = 5_000;

export async function readRungNotices(search: string): Promise<NoticeRecord[]> {
  return listRungNotices(await openDatabase(), serverNow() + RUNG_GRACE_MS, search);
}

export async function readNewNoticeCount(): Promise<number> {
  return countNewNotices(await openDatabase(), serverNow() + RUNG_GRACE_MS);
}

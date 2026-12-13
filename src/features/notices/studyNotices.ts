import { queueWrite } from '@/db/client';
import { deleteFutureNotices, latestNoticeFireAt, logNotices } from '@/db/repositories/notices';
import { announceNoticesChanged } from './noticeLog';
import { planStudyOccurrences } from './noticePlan';
import { serverNow } from '@/lib/serverClock';

/**
 * Keeps the Notifications log in step with the daily study reminder. A repeating notification leaves no
 * record of each time it rang, so the log is worked out from the reminder's time: one row per day, written
 * when the reminder is turned on or moved, and caught up whenever the app opens or comes back to the front.
 * Each step runs in the write queue; the callers (the reminder queue) run one at a time.
 */

export type StudyTime = { hour: number; minute: number };

/** Rows for every occurrence since the newest one logged, up to and including the next one to come. */
export async function catchUpStudyNotices(time: StudyTime, now: number = serverNow()): Promise<void> {
  await queueWrite(async (database) => {
    const planned = planStudyOccurrences(time, await latestNoticeFireAt(database, 'study'), now);
    await logNotices(database, planned, now);
  });
  announceNoticesChanged();
}

/** The reminder was turned on or moved: the next occurrence replaces any still to come, and nothing is backfilled. */
export async function startStudyNotices(time: StudyTime, now: number = serverNow()): Promise<void> {
  await queueWrite(async (database) => {
    await deleteFutureNotices(database, now, { kinds: ['study'] });
    await logNotices(database, planStudyOccurrences(time, null, now), now);
  });
  announceNoticesChanged();
}

/** The reminder was turned off: what rang until now is kept (caught up first), what was still to come goes. */
export async function stopStudyNotices(time: StudyTime, now: number = serverNow()): Promise<void> {
  await catchUpStudyNotices(time, now);
  await dropFutureStudyNotices(now);
}

/** The reminder is off: no row may stay that would never ring. */
export async function dropFutureStudyNotices(now: number = serverNow()): Promise<void> {
  const count = await queueWrite((database) => deleteFutureNotices(database, now, { kinds: ['study'] }));
  if (count > 0) announceNoticesChanged();
}

/** The time moved: occurrences at the old time are caught up first, then the next one is at the new time. */
export async function moveStudyNotices(oldTime: StudyTime, newTime: StudyTime, now: number = serverNow()): Promise<void> {
  await catchUpStudyNotices(oldTime, now);
  await startStudyNotices(newTime, now);
}

/** The log follows the reminder, but a failure there never undoes, hides or stops what the person or the app did to the reminder. */
export async function keepStudyNoticesInStep(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (error) {
    console.warn('[reviewer] study notifications not logged', error);
  }
}

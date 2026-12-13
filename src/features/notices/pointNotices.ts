import type { PointTransaction } from '@/api/points';
import { queueWrite } from '@/db/client';
import type { NewNotice } from '@/db/records';
import { logPointNotices, readPointsNoticeWatermark, savePointsNoticeWatermark } from '@/db/repositories/notices';
import { ringPointsActivity } from '@/notifications/pointsActivityNotification';
import { announceNoticesChanged } from './noticeLog';
import { noticesFromPointEvents } from './noticePlan';
import { serverNow } from '@/lib/serverClock';

export type PointEventsContext = {
  /** Points history is the screen in front as the answer lands: the person is looking at it, so nothing rings. */
  isOnShowingScreen: boolean;
  /** The answer was for the whole history (no search) and it has no rows at all: the first look can then start from zero. */
  isHistoryEmpty?: boolean;
};

type Found = { addedCount: number; notices: NewNotice[] };

/**
 * Turns an answer from `/points/transactions` into notices. No request of its own: every screen that loads
 * the history hands its answer here. Each new received / taken-back update is logged unread (the bell counts
 * it) and rings once, only when the phone already allows it and the person is not looking at the history.
 * Idempotent: a watermark of the highest id handled stops repeats, even after Clear all.
 */
export async function notePointEvents(events: PointTransaction[], context: PointEventsContext): Promise<void> {
  const now = serverNow();
  const found = await queueWrite<Found>(async (database) => {
    const watermark = await readPointsNoticeWatermark(database);
    if (watermark === null && events.length === 0) {
      // A phone with no history yet: from here on, every transfer is new.
      if (context.isHistoryEmpty) await savePointsNoticeWatermark(database, 0);
      return { addedCount: 0, notices: [] };
    }
    const plan = noticesFromPointEvents(events, watermark, now);
    if (plan.notices.length === 0 && plan.nextWatermark === null) return { addedCount: 0, notices: [] };
    return { addedCount: await logPointNotices(database, plan.notices, plan.nextWatermark, now), notices: plan.notices };
  });
  if (found.addedCount === 0) return;
  announceNoticesChanged();
  if (!context.isOnShowingScreen) await ringPointsActivity(found.notices);
}

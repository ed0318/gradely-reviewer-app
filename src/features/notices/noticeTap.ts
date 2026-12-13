import { examNoticeIdFor, readNotificationDateMs, studyNoticeId } from './noticePlan';
import { examNoticeUrl, HOME_NOTICE_URL, POINTS_HISTORY_NOTICE_URL, POINTS_TAB_NOTICE_URL } from './noticeRoutes';

/** What a tap on one of the phone's notifications should do: open `url`, and mark `noticeId` read (null: no row to mark). */
export type NoticeTap = { url: string; noticeId: string | null };

type TappedRequest = { identifier: string; content: { data?: unknown } };

/**
 * Works out a tap from what the notification carried. The daily study reminder has one id for every day, so
 * its row is found by the day the notification arrived; an exam reminder's row is its notification id; the
 * low-points alert and points updates were scheduled under their row's id. A notification this app did not
 * make for a notice (or an unknown kind) gives null.
 */
export function describeNoticeTap(request: TappedRequest, notificationDate: number): NoticeTap | null {
  const data = (request.content.data ?? {}) as { kind?: unknown; attemptId?: unknown };
  switch (data.kind) {
    case 'study-reminder':
      return { url: HOME_NOTICE_URL, noticeId: studyNoticeId(readNotificationDateMs(notificationDate)) };
    case 'exam-reminder':
      return typeof data.attemptId === 'string' ? { url: examNoticeUrl(data.attemptId), noticeId: examNoticeIdFor(request.identifier) } : null;
    case 'low-points':
      return { url: POINTS_TAB_NOTICE_URL, noticeId: request.identifier };
    case 'points-activity':
      return { url: POINTS_HISTORY_NOTICE_URL, noticeId: request.identifier };
    default:
      return null;
  }
}

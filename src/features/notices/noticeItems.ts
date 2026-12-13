import type { NoticeRecord } from '@/db/records';
import { noticeDayLabel, noticeTimeLabel } from './format';

/** What the list draws: a day's label, then that day's notifications, each knowing where it sits in its card. */
export type NoticeListItem =
  | { type: 'day'; key: string; label: string }
  | { type: 'notice'; key: string; notice: NoticeRecord; time: string; isFirst: boolean; isLast: boolean };

/** Groups newest-first notifications under one label per day, so the rows draw as one card per day. */
export function buildNoticeItems(notices: readonly NoticeRecord[], now: number): NoticeListItem[] {
  const items: NoticeListItem[] = [];
  notices.forEach((notice, index) => {
    const label = noticeDayLabel(notice.fireAt, now);
    const isFirst = index === 0 || noticeDayLabel(notices[index - 1].fireAt, now) !== label;
    const next = notices[index + 1];
    const isLast = next === undefined || noticeDayLabel(next.fireAt, now) !== label;
    if (isFirst) items.push({ type: 'day', key: `day-${label}`, label });
    items.push({ type: 'notice', key: notice.id, notice, time: noticeTimeLabel(notice.fireAt), isFirst, isLast });
  });
  return items;
}

import { describe, expect, it } from 'vitest';
import type { NoticeRecord } from '@/db/records';
import { manilaEpoch } from '@/lib/manilaDay';
import { noticeDayLabel } from '../format';
import { buildNoticeItems } from '../noticeItems';

const NOW = manilaEpoch(2026, 12, 13, 20, 0);
const notice = (id: string, fireAt: number): NoticeRecord => ({ id, kind: 'study', title: 't', body: 'b', url: '/(tabs)', fireAt, isRead: false });

describe('noticeDayLabel (AC4)', () => {
  it('says Today, Yesterday, then the short date with the weekday', () => {
    expect(noticeDayLabel(manilaEpoch(2026, 12, 13, 1, 0), NOW)).toBe('Today');
    expect(noticeDayLabel(manilaEpoch(2026, 12, 12, 23, 59), NOW)).toBe('Yesterday');
    expect(noticeDayLabel(manilaEpoch(2026, 12, 10, 8, 0), NOW)).toMatch(/Dec/);
  });
});

describe('buildNoticeItems', () => {
  it('puts one day label before each day and marks the first and last row of each day card', () => {
    const items = buildNoticeItems(
      [notice('a', manilaEpoch(2026, 12, 13, 19)), notice('b', manilaEpoch(2026, 12, 13, 9)), notice('c', manilaEpoch(2026, 12, 12, 19))],
      NOW,
    );
    expect(items.map((item) => item.type)).toEqual(['day', 'notice', 'notice', 'day', 'notice']);
    const rows = items.filter((item) => item.type === 'notice');
    expect(rows.map((row) => [row.key, row.isFirst, row.isLast])).toEqual([
      ['a', true, false],
      ['b', false, true],
      ['c', true, true],
    ]);
  });

  it('is empty for no notifications', () => {
    expect(buildNoticeItems([], NOW)).toEqual([]);
  });
});

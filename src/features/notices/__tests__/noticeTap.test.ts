import { describe, expect, it } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { describeNoticeTap } from '../noticeTap';
import { isTabNoticeUrl } from '../noticeRoutes';

const request = (identifier: string, data: unknown) => ({ identifier, content: { data } });

describe('describeNoticeTap (AC20, AC-A4)', () => {
  it('study: opens Home and finds the row by the Manila day the notification arrived (iOS seconds or Android ms)', () => {
    const arrived = manilaEpoch(2026, 12, 13, 19, 0);
    for (const date of [arrived, arrived / 1000]) {
      expect(describeNoticeTap(request('daily', { kind: 'study-reminder' }), date)).toEqual({ url: '/(tabs)', noticeId: 'study:2026-12-13' });
    }
  });

  it('exam: opens the take screen and finds exam:<notification id>', () => {
    expect(describeNoticeTap(request('n1', { kind: 'exam-reminder', attemptId: 'a1' }), 0)).toEqual({ url: '/exam/a1/take', noticeId: 'exam:n1' });
    expect(describeNoticeTap(request('n1', { kind: 'exam-reminder' }), 0)).toBeNull();
  });

  it('low points opens the Points tab; points updates open History; both find their row by identifier', () => {
    expect(describeNoticeTap(request('low-points:u', { kind: 'low-points' }), 0)).toEqual({ url: '/points', noticeId: 'low-points:u' });
    expect(describeNoticeTap(request('points:512', { kind: 'points-activity' }), 0)).toEqual({ url: '/points/history', noticeId: 'points:512' });
  });

  it('a notification this app did not make for a notice gives nothing', () => {
    expect(describeNoticeTap(request('x', null), 0)).toBeNull();
    expect(describeNoticeTap(request('x', { kind: 'other' }), 0)).toBeNull();
  });

  it('Home and Points are tab routes; History is pushed (AC-A1)', () => {
    expect(isTabNoticeUrl('/(tabs)')).toBe(true);
    expect(isTabNoticeUrl('/points')).toBe(true);
    expect(isTabNoticeUrl('/points/history')).toBe(false);
  });
});

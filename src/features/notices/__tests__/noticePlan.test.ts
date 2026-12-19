import { describe, expect, it } from 'vitest';
import type { PointTransaction } from '@/api/points';
import { manilaEpoch } from '@/lib/manilaDay';
import { describeExamNotice, describeLowPointsNotice, noticesFromPointEvents, planExamNotice, planStudyOccurrences, readNotificationDateMs } from '../noticePlan';

const DAY = 24 * 60 * 60 * 1000;
const at = (month: number, day: number, hour: number, minute = 0, year = 2026) => manilaEpoch(year, month, day, hour, minute);
const SEVEN_PM = { hour: 19, minute: 0 };
const ids = (notices: Array<{ id: string }>) => notices.map((notice) => notice.id);

describe('planStudyOccurrences (AC11-13)', () => {
  it('AC11: after 3 days closed, opening on day 4 at 20:00 logs days 2-4 that rang and the next one still to come', () => {
    const planned = planStudyOccurrences(SEVEN_PM, at(12, 10, 19), at(12, 13, 20));
    expect(ids(planned)).toEqual(['study:2026-12-11', 'study:2026-12-12', 'study:2026-12-13', 'study:2026-12-14']);
    expect(planned.map((notice) => notice.fireAt)).toEqual([at(12, 11, 19), at(12, 12, 19), at(12, 13, 19), at(12, 14, 19)]);
    expect(planned.filter((notice) => notice.fireAt > at(12, 13, 20))).toHaveLength(1);
  });

  it('AC12: turned on afresh (nothing after it) it logs only the next occurrence, never the days it was off', () => {
    expect(ids(planStudyOccurrences(SEVEN_PM, null, at(12, 13, 20)))).toEqual(['study:2026-12-14']);
    expect(ids(planStudyOccurrences(SEVEN_PM, null, at(12, 13, 18)))).toEqual(['study:2026-12-13']);
  });

  it('AC13: a moved time plans the next occurrence at the new time', () => {
    const [next] = planStudyOccurrences({ hour: 7, minute: 0 }, null, at(12, 13, 20));
    expect(next).toMatchObject({ id: 'study:2026-12-14', fireAt: at(12, 14, 7), kind: 'study', url: '/(tabs)', readAt: null });
  });

  it('logs nothing while the newest row is itself still to come', () => {
    expect(planStudyOccurrences(SEVEN_PM, at(12, 14, 19), at(12, 13, 20))).toEqual([]);
  });

  it('rolls over a month end and a year end', () => {
    expect(ids(planStudyOccurrences(SEVEN_PM, at(11, 29, 19), at(12, 1, 20)))).toEqual(['study:2026-11-30', 'study:2026-12-01', 'study:2026-12-02']);
    expect(ids(planStudyOccurrences(SEVEN_PM, at(12, 30, 19), at(1, 1, 20, 0, 2027)))).toEqual(['study:2026-12-31', 'study:2027-01-01', 'study:2027-01-02']);
  });

  it('never walks past the 30 days the log keeps', () => {
    const planned = planStudyOccurrences(SEVEN_PM, at(6, 1, 19), at(12, 13, 20));
    expect(planned.length).toBeLessThanOrEqual(33);
    expect(planned[0].fireAt).toBeGreaterThanOrEqual(at(12, 13, 20) - 31 * DAY);
  });
});

describe('exam and low-points notices (AC14, AC15)', () => {
  const reminder = { attemptId: 'a1', examName: 'Science quiz', itemCount: 10, scheduledAt: at(12, 20, 9), remindMinutesBefore: 5 };

  it('AC14: a reminder is a future row under exam:<notification id>, with the words the phone shows', () => {
    const notice = planExamNotice(reminder, 'n1', at(12, 13, 20));
    expect(notice).toEqual({
      id: 'exam:n1',
      kind: 'exam',
      title: 'Time to review',
      body: 'Science quiz starts in 5 min · 10 items',
      url: '/exam/a1/take',
      fireAt: at(12, 20, 8, 55),
      readAt: null,
    });
  });

  it('has no row when the reminder would already be past, and says "starts now" at 0 minutes', () => {
    expect(planExamNotice(reminder, 'n1', at(12, 21, 0))).toBeNull();
    expect(describeExamNotice({ notificationId: 'n', attemptId: 'a', examName: 'Quiz', itemCount: 1, remindMinutesBefore: 0, fireAt: 1 }).body).toBe('Quiz starts now · 1 item');
  });

  it('AC15: a low-points row is due now and opens Points', () => {
    expect(describeLowPointsNotice('low-points:x', 20, 5000)).toMatchObject({ id: 'low-points:x', kind: 'low_points', title: 'Running low on points', fireAt: 5000, url: '/points' });
    expect(describeLowPointsNotice('low-points:y', -120, 5000).title).toBe('Your balance is below zero');
  });
});

function event(overrides: Partial<PointTransaction>): PointTransaction {
  return { id: 1, type: 'transfer_in', units: 200, balanceAfterUnits: 200, examName: null, itemCount: null, counterpartyName: 'Ben C.', refundedPurchaseUnits: null, createdAt: '2026-12-13T10:00:00Z', ...overrides };
}

describe('noticesFromPointEvents (AC16-19)', () => {
  const NOW = at(12, 13, 20);

  it('AC16: a received transfer above the watermark is one unread row due now, and the watermark moves up', () => {
    const plan = noticesFromPointEvents([event({ id: 512 })], 500, NOW);
    expect(plan.notices).toEqual([
      { id: 'points:512', kind: 'points_received', title: 'Points received', body: 'Ben C. sent you 50 points.', url: '/points/history', fireAt: NOW, readAt: null },
    ]);
    expect(plan.nextWatermark).toBe(512);
  });

  it('AC16: an id at or below the watermark adds nothing and leaves it', () => {
    expect(noticesFromPointEvents([event({ id: 500 }), event({ id: 12 })], 500, NOW)).toEqual({ notices: [], nextWatermark: null });
  });

  it('AC17: the first look (no watermark) logs nothing and only sets it to the highest id', () => {
    expect(noticesFromPointEvents([event({ id: 7 }), event({ id: 9 })], null, NOW)).toEqual({ notices: [], nextWatermark: 9 });
  });

  it('AC18: clawbacks and negative refunds are "taken back"; other kinds log nothing', () => {
    const plan = noticesFromPointEvents(
      [
        event({ id: 601, type: 'transfer_clawback', units: -4, counterpartyName: 'Ana L.' }),
        event({ id: 602, type: 'refund', units: -1 }),
        event({ id: 603, type: 'refund', units: 0 }),
        event({ id: 604, type: 'refund', units: 100 }),
        event({ id: 605, type: 'purchase', units: 400 }),
        event({ id: 606, type: 'charge', units: -4 }),
        event({ id: 607, type: 'ad_reward', units: 2 }),
        event({ id: 608, type: 'adjustment', units: 8 }),
      ],
      600,
      NOW,
    );
    expect(plan.notices.map((notice) => [notice.id, notice.kind, notice.body])).toEqual([
      ['points:601', 'points_taken_back', '1 point taken back because the purchase by Ana L. was refunded.'],
      ['points:602', 'points_taken_back', '0.25 points taken back because your purchase was refunded.'],
    ]);
    expect(plan.nextWatermark).toBe(608);
  });

  describe('the welcome points', () => {
    const welcome = (overrides: Partial<PointTransaction> = {}) => event({ id: 1, type: 'welcome_bonus', units: 400, counterpartyName: null, createdAt: '2026-12-13T09:00:00Z', ...overrides });
    const WELCOME_NOTICE = {
      id: 'points:1',
      kind: 'points_received',
      title: 'Welcome points',
      body: 'You got 100 points to start. Each exam item costs 0.25 points.',
      url: '/points/history',
      fireAt: NOW,
      readAt: null,
    };

    it('the first look logs the welcome row as the one unread notice and still sets the watermark', () => {
      expect(noticesFromPointEvents([welcome()], null, NOW)).toEqual({ notices: [WELCOME_NOTICE], nextWatermark: 1 });
    });

    it('the first look logs only the welcome row, not the older transfers beside it', () => {
      const plan = noticesFromPointEvents([event({ id: 9 }), welcome()], null, NOW);
      expect(plan.notices.map((notice) => notice.id)).toEqual(['points:1']);
      expect(plan.nextWatermark).toBe(9);
    });

    it('the first look without a welcome row logs nothing', () => {
      expect(noticesFromPointEvents([event({ id: 7 })], null, NOW)).toEqual({ notices: [], nextWatermark: 7 });
    });

    it('a welcome row above the watermark is a notice', () => {
      expect(noticesFromPointEvents([welcome({ id: 12 })], 10, NOW)).toEqual({ notices: [{ ...WELCOME_NOTICE, id: 'points:12' }], nextWatermark: 12 });
    });

    it('a welcome row at or below the watermark adds nothing (an existing phone gets no flood)', () => {
      expect(noticesFromPointEvents([welcome({ id: 10 })], 10, NOW)).toEqual({ notices: [], nextWatermark: null });
    });

    it('a welcome row over 30 days old is dropped, on the first look too', () => {
      const old = welcome({ createdAt: '2026-10-01T00:00:00Z' });
      expect(noticesFromPointEvents([old], null, NOW)).toEqual({ notices: [], nextWatermark: 1 });
      expect(noticesFromPointEvents([{ ...old, id: 12 }], 10, NOW)).toEqual({ notices: [], nextWatermark: 12 });
    });

    it('a welcome row of zero units gave nothing and logs nothing', () => {
      expect(noticesFromPointEvents([welcome({ units: 0 })], null, NOW)).toEqual({ notices: [], nextWatermark: 1 });
    });

    it('reading the same answer again gives the same notice id, so the log keeps one row', () => {
      const first = noticesFromPointEvents([welcome()], null, NOW).notices;
      const again = noticesFromPointEvents([welcome()], null, NOW + 1000).notices;
      expect(again.map((notice) => notice.id)).toEqual(first.map((notice) => notice.id));
    });
  });

  it('AC19: a deleted sender reads as a deleted account', () => {
    const [received] = noticesFromPointEvents([event({ id: 2, counterpartyName: null })], 1, NOW).notices;
    expect(received.body).toBe('A deleted account sent you 50 points.');
    const [clawback] = noticesFromPointEvents([event({ id: 3, type: 'transfer_clawback', units: -4, counterpartyName: null })], 1, NOW).notices;
    expect(clawback.body).toBe('1 point taken back because the purchase by a deleted account was refunded.');
  });

  it('drops a transaction that is itself over 30 days old, but still moves the watermark', () => {
    const plan = noticesFromPointEvents([event({ id: 50, createdAt: '2026-10-01T00:00:00Z' })], 10, NOW);
    expect(plan).toEqual({ notices: [], nextWatermark: 50 });
  });

  it('an empty answer changes nothing', () => {
    expect(noticesFromPointEvents([], 5, NOW)).toEqual({ notices: [], nextWatermark: null });
  });
});

describe('readNotificationDateMs', () => {
  it('reads iOS seconds and Android milliseconds', () => {
    expect(readNotificationDateMs(1_765_000_000)).toBe(1_765_000_000_000);
    expect(readNotificationDateMs(1_765_000_000_000)).toBe(1_765_000_000_000);
  });
});

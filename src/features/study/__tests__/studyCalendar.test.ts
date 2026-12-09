import { afterEach, describe, expect, it } from 'vitest';
import { computeStreak, countDaysUntil, countQuestionsOn, isLocalDay, parseDailyGoal, previousDay, toLocalDay } from '../studyCalendar';
import type { StudyDay } from '../studyTypes';

describe('countDaysUntil', () => {
  it('is 0 on the day itself, 1 the day before, negative once passed', () => {
    expect(countDaysUntil('2026-12-08', '2026-12-08')).toBe(0);
    expect(countDaysUntil('2026-12-09', '2026-12-08')).toBe(1);
    expect(countDaysUntil('2026-12-07', '2026-12-08')).toBe(-1);
    expect(countDaysUntil('2026-12-08', '2027-01-08')).toBe(-31);
  });

  it('crosses 31 Dec into 1 Jan', () => {
    expect(countDaysUntil('2027-01-01', '2026-12-31')).toBe(1);
    expect(countDaysUntil('2027-01-01', '2026-12-30')).toBe(2);
  });

  it('knows February: 28 days in 2027, 29 in 2028, and 1900 and 2100 are not leap years', () => {
    expect(countDaysUntil('2027-03-01', '2027-02-01')).toBe(28);
    expect(countDaysUntil('2028-03-01', '2028-02-01')).toBe(29);
    expect(countDaysUntil('1900-03-01', '1900-02-01')).toBe(28);
    expect(countDaysUntil('2100-03-01', '2100-02-01')).toBe(28);
    expect(countDaysUntil('2000-03-01', '2000-02-01')).toBe(29);
    expect(countDaysUntil('2028-02-29', '2028-02-28')).toBe(1);
  });

  it('counts across 30- and 31-day months', () => {
    expect(countDaysUntil('2026-05-01', '2026-04-30')).toBe(1);
    expect(countDaysUntil('2026-06-01', '2026-05-31')).toBe(1);
    expect(countDaysUntil('2026-07-01', '2026-06-01')).toBe(30);
    expect(countDaysUntil('2026-08-01', '2026-07-01')).toBe(31);
  });

  it('counts a long span in whole days', () => {
    expect(countDaysUntil('2027-12-08', '2026-12-08')).toBe(365);
    expect(countDaysUntil('2028-12-08', '2027-12-08')).toBe(366);
    // 100 years hold 25 leap days, but 2100 is not one of them.
    expect(countDaysUntil('2126-12-08', '2026-12-08')).toBe(36524);
  });

  it('throws on text that is not a day', () => {
    expect(() => countDaysUntil('2026-02-30', '2026-12-08')).toThrow(RangeError);
    expect(() => countDaysUntil('soon', '2026-12-08')).toThrow(RangeError);
  });
});

describe('previousDay', () => {
  it('steps back over month, year and leap-day boundaries', () => {
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
    expect(previousDay('2026-05-01')).toBe('2026-04-30');
    expect(previousDay('2026-12-08')).toBe('2026-12-07');
  });
});

describe('isLocalDay', () => {
  it('accepts real dates only, in the YYYY-MM-DD form', () => {
    expect(isLocalDay('2028-02-29')).toBe(true);
    expect(isLocalDay('2027-02-29')).toBe(false);
    expect(isLocalDay('2026-13-01')).toBe(false);
    expect(isLocalDay('2026-00-10')).toBe(false);
    expect(isLocalDay('2026-1-1')).toBe(false);
    expect(isLocalDay('2026-12-08T10:00')).toBe(false);
    expect(isLocalDay(20261208)).toBe(false);
    expect(isLocalDay(null)).toBe(false);
  });
});

describe('toLocalDay', () => {
  const originalZone = process.env.TZ;
  afterEach(() => {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });

  it('follows the phone’s time zone, and the countdown stays whole days when it changes', () => {
    const instant = Date.UTC(2026, 11, 8, 20, 0, 0);
    process.env.TZ = 'Asia/Manila';
    const inManila = toLocalDay(instant);
    process.env.TZ = 'America/Los_Angeles';
    const inLosAngeles = toLocalDay(instant);
    expect([inManila, inLosAngeles]).toEqual(['2026-12-09', '2026-12-08']);
    expect(countDaysUntil('2026-12-25', inManila)).toBe(16);
    expect(countDaysUntil('2026-12-25', inLosAngeles)).toBe(17);
  });

  it('counts days across a daylight-saving change as whole days', () => {
    process.env.TZ = 'America/New_York';
    const before = toLocalDay(new Date(2026, 2, 7, 12).getTime());
    const after = toLocalDay(new Date(2026, 2, 9, 12).getTime());
    expect(countDaysUntil(after, before)).toBe(2);
  });

  it("formats the phone's own calendar day, padded", () => {
    expect(toLocalDay(new Date(2026, 0, 5, 23, 59, 59).getTime())).toBe('2026-01-05');
    expect(toLocalDay(new Date(2026, 11, 31, 0, 0, 0).getTime())).toBe('2026-12-31');
    expect(toLocalDay(new Date(2028, 1, 29, 12).getTime())).toBe('2028-02-29');
  });

  it('moves to the next day at local midnight, not at UTC midnight', () => {
    expect(toLocalDay(new Date(2026, 5, 9, 23, 59, 59, 999).getTime())).toBe('2026-06-09');
    expect(toLocalDay(new Date(2026, 5, 10, 0, 0, 0, 0).getTime())).toBe('2026-06-10');
  });

  it('gives the countdown the same whole days whatever the hour', () => {
    const exam = '2026-12-25';
    expect(countDaysUntil(exam, toLocalDay(new Date(2026, 11, 8, 0, 1).getTime()))).toBe(17);
    expect(countDaysUntil(exam, toLocalDay(new Date(2026, 11, 8, 23, 59).getTime()))).toBe(17);
  });
});

const day = (examItems: number, cards = 0): StudyDay => ({ examItems, cards });

describe('countQuestionsOn', () => {
  it('adds exam items and cards, and is 0 for a day with no entry', () => {
    const days = { '2026-12-08': day(10, 5) };
    expect(countQuestionsOn(days, '2026-12-08')).toBe(15);
    expect(countQuestionsOn(days, '2026-12-07')).toBe(0);
  });
});

describe('computeStreak', () => {
  it('is 0 with no study', () => {
    expect(computeStreak({}, '2026-12-08')).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    const days = { '2026-12-08': day(1), '2026-12-07': day(0, 3), '2026-12-06': day(5) };
    expect(computeStreak(days, '2026-12-08')).toBe(3);
  });

  it('keeps yesterday’s streak alive while today has no study yet', () => {
    const days = { '2026-12-07': day(1), '2026-12-06': day(1) };
    expect(computeStreak(days, '2026-12-08')).toBe(2);
  });

  it('is 0 when the last study was the day before yesterday', () => {
    expect(computeStreak({ '2026-12-06': day(9) }, '2026-12-08')).toBe(0);
  });

  it('stops at the first empty day', () => {
    const days = { '2026-12-08': day(1), '2026-12-07': day(1), '2026-12-05': day(1) };
    expect(computeStreak(days, '2026-12-08')).toBe(2);
  });

  it('counts a day of one question and does not depend on a goal', () => {
    expect(computeStreak({ '2026-12-08': day(0, 1) }, '2026-12-08')).toBe(1);
  });

  it('runs across a year end and a leap day', () => {
    const yearEnd = { '2027-01-02': day(1), '2027-01-01': day(1), '2026-12-31': day(1), '2026-12-30': day(1) };
    expect(computeStreak(yearEnd, '2027-01-02')).toBe(4);
    const leap = { '2028-03-01': day(1), '2028-02-29': day(1), '2028-02-28': day(1) };
    expect(computeStreak(leap, '2028-03-01')).toBe(3);
  });

  it('ignores days after today (a clock set back)', () => {
    expect(computeStreak({ '2026-12-09': day(4), '2026-12-10': day(4) }, '2026-12-08')).toBe(0);
  });

  it('handles the full kept log of 400 days', () => {
    const days: Record<string, StudyDay> = {};
    let cursor = '2026-12-08';
    for (let index = 0; index < 400; index += 1) {
      days[cursor] = day(1);
      cursor = previousDay(cursor);
    }
    expect(computeStreak(days, '2026-12-08')).toBe(400);
  });
});

describe('parseDailyGoal', () => {
  it('accepts whole numbers from 1 to 500, trimmed', () => {
    expect(parseDailyGoal('1')).toEqual({ goal: 1 });
    expect(parseDailyGoal(' 20 ')).toEqual({ goal: 20 });
    expect(parseDailyGoal('500')).toEqual({ goal: 500 });
    expect(parseDailyGoal('007')).toEqual({ goal: 7 });
  });

  it('refuses numbers outside the range', () => {
    expect(parseDailyGoal('0')).toEqual({ error: 'out_of_range' });
    expect(parseDailyGoal('501')).toEqual({ error: 'out_of_range' });
    expect(parseDailyGoal('-3')).toEqual({ error: 'out_of_range' });
    expect(parseDailyGoal('99999999999999999999')).toEqual({ error: 'out_of_range' });
  });

  it('refuses anything that is not a whole number', () => {
    for (const text of ['', '   ', 'abc', '12.5', '1e2', '1,000', '10 questions', '+5', '٣']) {
      expect(parseDailyGoal(text)).toEqual({ error: 'not_a_number' });
    }
  });
});

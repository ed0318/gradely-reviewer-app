import { describe, expect, it } from 'vitest';
import { clockToDate, dateToDay, dayToDate, formatClock, formatLongDay, formatShortDay } from '../formatStudyDay';

describe('study day formatting', () => {
  it('round-trips a stored day through a Date, across month and year ends and leap days', () => {
    for (const day of ['2026-12-31', '2027-01-01', '2028-02-29', '2027-03-01']) expect(dateToDay(dayToDate(day))).toBe(day);
  });

  it('builds the date at local midnight, so the phone zone cannot move the day', () => {
    const date = dayToDate('2027-01-16');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2027, 0, 16, 0]);
  });

  it('writes the short form with the weekday, month and date, and the long form in full', () => {
    expect(formatShortDay('2027-01-16')).toMatch(/16/);
    expect(formatShortDay('2027-01-16')).toMatch(/Jan/);
    expect(formatLongDay('2027-01-16')).toMatch(/January/);
  });

  it('builds a clock time on today with seconds at zero', () => {
    const moment = clockToDate(19, 5);
    expect([moment.getHours(), moment.getMinutes(), moment.getSeconds()]).toEqual([19, 5, 0]);
    expect(formatClock(19, 5)).toMatch(/(7|19):05/);
  });
});

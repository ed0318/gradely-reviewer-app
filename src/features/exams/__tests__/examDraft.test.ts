import { describe, expect, it } from 'vitest';
import { calculateExamCostUnits, formatPoints } from '@/lib/pointUnits';
import {
  balanceAfterUnits,
  costOfExam,
  fixedItemCount,
  suggestExamName,
} from '../examDraft';
import { buildDefaultSchedule, composeScheduledAt, computeReminderAt, isScheduleInPast, parseRemindMinutes } from '../scheduleTimes';
import { manilaEpoch } from '@/lib/manilaDay';

describe('the cost of an exam', () => {
  it('is one unit an item, so 30 items cost 30 units (7.5 points)', () => {
    expect(calculateExamCostUnits(30)).toBe(30);
    expect(formatPoints(calculateExamCostUnits(30))).toBe('7.5');
    expect(formatPoints(calculateExamCostUnits(1))).toBe('0.25');
    expect(formatPoints(calculateExamCostUnits(100))).toBe('25');
  });

  it('shows the balance after as units, never a float', () => {
    expect(balanceAfterUnits(568, 30)).toBe(538);
    expect(formatPoints(538)).toBe('134.5');
    expect(balanceAfterUnits(null, 30)).toBeNull();
  });

  it('prices every item at one unit, and nothing while there are none', () => {
    expect(costOfExam(84)).toBe(84);
    expect(costOfExam(100)).toBe(100);
    expect(costOfExam(0)).toBe(0);
  });
});

describe('the fixed item count', () => {
  it('is every question of the topic, up to the 100 an exam holds', () => {
    expect(fixedItemCount(84)).toBe(84);
    expect(fixedItemCount(1)).toBe(1);
    expect(fixedItemCount(500)).toBe(100);
    expect(fixedItemCount(0)).toBe(0);
  });

  it('suggests a name, numbered after the first exam on the topic', () => {
    expect(suggestExamName(' Pharmacology ', 0)).toBe('Pharmacology');
    expect(suggestExamName('Pharmacology', 4)).toBe('Pharmacology #5');
  });
});

describe('the schedule and its reminder', () => {
  it('puts the chosen day and clock time together, seconds cleared', () => {
    const when = composeScheduledAt(new Date(2026, 10, 26, 3, 4, 5), new Date(2000, 0, 1, 19, 30, 59));
    expect(when).toBe(manilaEpoch(2026, 11, 26, 19, 30));
  });

  it('rings the chosen minutes before, or not at all without minutes', () => {
    const start = new Date(2026, 10, 26, 19, 0).getTime();
    const now = new Date(2026, 10, 26, 12, 0).getTime();
    expect(computeReminderAt(start, 30, now)).toBe(new Date(2026, 10, 26, 18, 30).getTime());
    expect(computeReminderAt(start, 0, now)).toBe(start);
    expect(computeReminderAt(start, null, now)).toBeNull();
  });

  it('skips a reminder whose moment has passed', () => {
    const start = new Date(2026, 10, 26, 19, 0).getTime();
    expect(computeReminderAt(start, 30, new Date(2026, 10, 26, 18, 45).getTime())).toBeNull();
    expect(isScheduleInPast(start, start)).toBe(true);
    expect(isScheduleInPast(start, start - 1)).toBe(false);
  });

  it('reads the minutes box', () => {
    expect(parseRemindMinutes('45')).toBe(45);
    expect(parseRemindMinutes('')).toBeNull();
    expect(parseRemindMinutes('12345')).toBe(1234);
  });

  it('starts the schedule tonight at 7 PM, or tomorrow when that is under an hour away', () => {
    // Manila's clock, whatever zone the phone is in: the picker's Date carries Manila's wall clock in its own fields.
    expect(buildDefaultSchedule(manilaEpoch(2026, 11, 24, 10, 0)).day).toEqual(new Date(2026, 10, 24, 19, 0));
    expect(buildDefaultSchedule(manilaEpoch(2026, 11, 24, 18, 30)).day).toEqual(new Date(2026, 10, 25, 19, 0));
    expect(buildDefaultSchedule(manilaEpoch(2026, 12, 31, 18, 30)).day).toEqual(new Date(2027, 0, 1, 19, 0));
  });
});

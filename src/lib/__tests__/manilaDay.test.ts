import { describe, expect, it } from 'vitest';
import { pinPhoneZone } from '@/testing/phoneZone';
import { formatManilaClock, formatManilaDayAndClock, formatManilaShortDay } from '../formatManilaTime';
import {
  daysBetweenIso,
  manilaEpoch,
  manilaEpochOfWallClock,
  manilaIsoDay,
  manilaParts,
  manilaStartOfDay,
  manilaWallClockDate,
  nextManilaMidnight,
} from '../manilaDay';

const ZONES = ['Asia/Manila', 'America/New_York', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/London'];

describe('Manila days and clocks', () => {
  pinPhoneZone('America/New_York');

  it('reads the Manila date and clock of an instant, whatever zone the phone is in', () => {
    const instant = Date.UTC(2026, 11, 13, 16, 30); // 00:30 on the 14th in Manila
    for (const zone of ZONES) {
      process.env.TZ = zone;
      expect(manilaParts(instant)).toEqual({ year: 2026, month: 12, day: 14, hour: 0, minute: 30, weekday: 1 });
      expect(manilaIsoDay(instant)).toBe('2026-12-14');
    }
  });

  it('builds the instant of a Manila wall clock, and rolls a day or hour past the end over', () => {
    expect(manilaEpoch(2026, 12, 14, 0, 30)).toBe(Date.UTC(2026, 11, 13, 16, 30));
    expect(manilaEpoch(2026, 12, 32, 19, 0)).toBe(manilaEpoch(2027, 1, 1, 19, 0));
    expect(manilaEpoch(2026, 12, 31, 24, 0)).toBe(manilaEpoch(2027, 1, 1, 0, 0));
  });

  it('finds the next Manila midnight and the start of the day', () => {
    const instant = manilaEpoch(2026, 12, 13, 23, 59);
    expect(nextManilaMidnight(instant)).toBe(manilaEpoch(2026, 12, 14, 0, 0));
    expect(manilaStartOfDay(instant)).toBe(manilaEpoch(2026, 12, 13, 0, 0));
    expect(nextManilaMidnight(manilaEpoch(2026, 12, 14, 0, 0))).toBe(manilaEpoch(2026, 12, 15, 0, 0));
  });

  it('counts whole days between two stored days', () => {
    expect(daysBetweenIso('2026-12-13', '2026-12-25')).toBe(12);
    expect(daysBetweenIso('2026-12-25', '2026-12-13')).toBe(-12);
  });

  it('hands a picker the Manila wall clock in its own fields, and reads a pick back, in any phone zone', () => {
    const instant = manilaEpoch(2026, 12, 13, 19, 30);
    for (const zone of ZONES) {
      process.env.TZ = zone;
      const picker = manilaWallClockDate(instant);
      expect([picker.getFullYear(), picker.getMonth() + 1, picker.getDate(), picker.getHours(), picker.getMinutes()]).toEqual([2026, 12, 13, 19, 30]);
      expect(manilaEpochOfWallClock(picker)).toBe(instant);
    }
  });

  it('keeps the date, at the next hour the phone has, when its zone skips the hour (New York, spring forward 2027-03-14, 02:30)', () => {
    const instant = manilaEpoch(2027, 3, 14, 2, 30);
    const picker = manilaWallClockDate(instant);
    expect([picker.getFullYear(), picker.getMonth() + 1, picker.getDate()]).toEqual([2027, 3, 14]);
    // The zone has no 02:30 that day: the picker shows the next hour it has.
    expect(picker.getHours()).toBe(3);
  });
});

describe('Manila words in the phone’s language', () => {
  pinPhoneZone('America/New_York');

  it('write the Manila day and clock, the same in every phone zone', () => {
    const instant = manilaEpoch(2026, 11, 26, 19, 0);
    const readings = ZONES.map((zone) => {
      process.env.TZ = zone;
      return [formatManilaShortDay(instant), formatManilaClock(instant), formatManilaDayAndClock(instant)];
    });
    for (const reading of readings) expect(reading).toEqual(readings[0]);
    expect(readings[0][0]).toMatch(/Nov/);
    expect(readings[0][0]).toMatch(/26/);
    expect(readings[0][1]).toMatch(/7:00/);
    expect(readings[0][2]).toContain(' · ');
  });

  it('puts a late-evening New York instant on the next Manila day', () => {
    // 23:00 on 22 Nov in New York is 12:00 on 23 Nov in Manila.
    const instant = Date.UTC(2026, 10, 23, 4, 0);
    expect(formatManilaShortDay(instant)).toMatch(/23/);
  });
});

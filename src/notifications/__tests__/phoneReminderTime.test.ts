import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { pinPhoneZone } from '@/testing/phoneZone';
import { toPhoneReminderClock, toPhoneReminderDate } from '../phoneReminderTime';

/**
 * A reminder set for Manila's clock is handed to the phone as the phone's own
 * reading of the real instant. With nothing anchored the app's clock is the
 * phone's, so skew is nothing and only the phone's zone moves the reading.
 */
const NOON_IN_MANILA = manilaEpoch(2026, 12, 13, 12, 0);

describe('the phone’s reading of a Manila reminder time', () => {
  pinPhoneZone('America/New_York');
  // Time held still, so the skew between the phone's clock and the app's reads as nothing, not as a millisecond.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });
    vi.setSystemTime(NOON_IN_MANILA);
  });
  afterEach(() => vi.useRealTimers());

  it('is the same clock time when the phone is on Manila’s clock', () => {
    process.env.TZ = 'Asia/Manila';
    expect(toPhoneReminderClock({ hour: 19, minute: 0 }, NOON_IN_MANILA)).toEqual({ hour: 19, minute: 0 });
  });

  it('is shifted by the phone’s zone: Manila 19:00 is 06:00 in New York in December', () => {
    expect(toPhoneReminderClock({ hour: 19, minute: 0 }, NOON_IN_MANILA)).toEqual({ hour: 6, minute: 0 });
  });

  it('follows a zone with half-hour and extreme offsets', () => {
    process.env.TZ = 'Asia/Kolkata';
    expect(toPhoneReminderClock({ hour: 19, minute: 0 }, NOON_IN_MANILA)).toEqual({ hour: 16, minute: 30 });
    process.env.TZ = 'Pacific/Kiritimati';
    expect(toPhoneReminderClock({ hour: 19, minute: 0 }, NOON_IN_MANILA)).toEqual({ hour: 1, minute: 0 });
  });

  it('hands a one-off reminder over as the same real instant', () => {
    const fireAt = manilaEpoch(2026, 12, 20, 18, 30);
    for (const zone of ['Asia/Manila', 'America/New_York', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      expect(toPhoneReminderDate(fireAt).getTime()).toBe(fireAt);
    }
  });
});

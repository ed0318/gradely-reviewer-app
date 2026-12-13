import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointTransaction } from '@/api/points';
import { buildHistoryRow } from '@/features/points/historyRows';
import { msUntilSlotFrees } from '@/features/points/slotTimer';
import { planStudyOccurrences } from '@/features/notices/noticePlan';
import { computeReminderAt } from '@/features/exams/scheduleTimes';
import { toPhoneReminderClock, toPhoneReminderDate } from '@/notifications/phoneReminderTime';
import { manilaEpoch } from '@/lib/manilaDay';
import { formatDateAndTime } from '@/lib/formatDateTime';
import { clockSkew, noteServerDate, phoneTimeFor, serverNow } from '@/lib/serverClock';
import { toManilaDay } from '@/features/study/studyCalendar';
import { isPendingFresh, PENDING_LIFETIME_MS } from '@/features/account/appleWeb/pendingAppleWebSignIn';
import { pinPhoneZone } from '@/testing/phoneZone';

vi.mock('expo-secure-store', () => ({ getItem: () => null, getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));

/**
 * Ed, 13 Dec: the app must not be affected when the phone's date, time or zone
 * is changed; it always uses the server's clock and Asia/Manila. Each case sets
 * the phone one way, lets the API answer once more (as the first read after
 * returning to the app does), and checks that what is shown or decided is what
 * it was. The last block checks what a change does in the seconds before that answer.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 20:00 on 13 Dec in Manila. */
const SERVER_NOW = manilaEpoch(2026, 12, 13, 20, 0);

/** An answer from the API, as the client reads it: the Date header, and the monotonic time either side. */
function answer(serverMs = SERVER_NOW + performance.now() - START_MONO) {
  const at = performance.now();
  noteServerDate(new Date(serverMs).toUTCString(), at, at);
}
let START_MONO = 0;

const phoneChanges: Array<[string, () => void]> = [
  ['two days ahead', () => vi.setSystemTime(Date.now() + 2 * DAY)],
  ['one day back', () => vi.setSystemTime(Date.now() - DAY)],
  ['three hours ahead', () => vi.setSystemTime(Date.now() + 3 * HOUR)],
  ['set to another zone (New York)', () => void (process.env.TZ = 'America/New_York')],
  ['set to another zone (Kiritimati, UTC+14)', () => void (process.env.TZ = 'Pacific/Kiritimati')],
];

const transaction = (createdAt: string): PointTransaction => ({
  id: 1,
  type: 'purchase',
  units: 280,
  balanceAfterUnits: 280,
  examName: null,
  itemCount: null,
  counterpartyName: null,
  refundedPurchaseUnits: null,
  createdAt,
});

/** Everything the app shows or decides from the time, as plain values. */
function snapshot() {
  const now = serverNow();
  const fireAt = manilaEpoch(2026, 12, 14, 18, 30);
  return {
    // The Earn "next ad" wait: the slot frees ten minutes from now, by the server.
    slotWait: Math.round((msUntilSlotFrees(0, new Date(SERVER_NOW + 10 * 60_000).toISOString(), now) ?? 0) / 1000),
    // Points history day labels.
    todayRow: buildHistoryRow(transaction(new Date(SERVER_NOW - 30 * 60_000).toISOString()), new Date(now)).when,
    yesterdayRow: buildHistoryRow(transaction(new Date(SERVER_NOW - DAY).toISOString()), new Date(now)).when,
    // Study "today" and what a streak counts.
    studyToday: toManilaDay(now),
    // The expiry of something that lives ten minutes.
    freshAtNineMinutes: isPendingFresh({ state: 's', codeVerifier: 'v', mode: 'sign_in', createdAt: now - 9 * 60_000 }, now),
    freshAtElevenMinutes: isPendingFresh({ state: 's', codeVerifier: 'v', mode: 'sign_in', createdAt: now - PENDING_LIFETIME_MS - 60_000 }, now),
    // An exam reminder 30 minutes before 18:30 tomorrow, and the real instant it is handed to the phone for.
    reminderAt: computeReminderAt(fireAt, 30, now),
    reminderRealInstant: toPhoneReminderDate(fireAt).getTime() - clockSkew(),
    // The study reminder's occurrences from now: Manila 19:00 each day.
    studyNotices: planStudyOccurrences({ hour: 19, minute: 0 }, null, now).map((notice) => notice.id),
    stamp: formatDateAndTime(now),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  vi.setSystemTime(SERVER_NOW);
  START_MONO = performance.now();
});
afterEach(() => vi.useRealTimers());

describe('the phone’s date, time and zone changed', () => {
  pinPhoneZone('Asia/Manila');
  it('starts from the values a phone on Manila’s clock gives', () => {
    answer();
    const base = snapshot();
    expect(base.slotWait).toBe(601);
    expect(base.todayRow).toBe('Today · 19:30');
    expect(base.yesterdayRow).toBe('Dec 12 · 20:00');
    expect(base.studyToday).toBe('2026-12-13');
    expect(base.freshAtNineMinutes).toBe(true);
    expect(base.freshAtElevenMinutes).toBe(false);
    // 19:00 has passed in Manila (it is 20:00): the next one is tomorrow's.
    expect(base.studyNotices).toEqual(['study:2026-12-14']);
  });

  it.each(phoneChanges)('changes nothing that is shown or decided: %s', (_, change) => {
    answer();
    const before = snapshot();
    change();
    answer();
    expect(snapshot()).toEqual(before);
  });

  it.each(phoneChanges.slice(1))('changes nothing even before the API answers again, when it is only a back date or a zone: %s', (name, change) => {
    if (name === 'three hours ahead') return;
    answer();
    const before = snapshot();
    change();
    expect(snapshot()).toEqual(before);
  });

  it('is put right by the API’s next answer when the phone was set forward', () => {
    answer();
    const before = snapshot();
    vi.setSystemTime(Date.now() + 2 * DAY);
    // Until the server is heard from again, the app follows the phone forward (the phone may only have slept)...
    expect(serverNow()).toBeGreaterThan(SERVER_NOW + DAY);
    answer();
    // ... and the answer pulls it straight back.
    expect(serverNow()).toBeLessThan(SERVER_NOW + 1_000);
    expect(snapshot()).toEqual(before);
  });

  it('hands every reminder to the phone as the phone’s own reading of the real instant, whatever it is off by', () => {
    const fireAt = manilaEpoch(2026, 12, 14, 18, 30);
    vi.setSystemTime(SERVER_NOW + 2 * DAY);
    answer();
    // The Date header has whole seconds: the skew is right to within one.
    expect(Math.abs(clockSkew() - 2 * DAY)).toBeLessThanOrEqual(1000);
    expect(Math.abs(phoneTimeFor(fireAt) - (fireAt + 2 * DAY))).toBeLessThanOrEqual(1000);
    expect(Math.abs(toPhoneReminderDate(fireAt).getTime() - (fireAt + 2 * DAY))).toBeLessThanOrEqual(1000);
  });
});

describe('the study reminder on a phone in another zone or off the real time', () => {
  pinPhoneZone('America/New_York');

  it('rings at Manila’s 19:00 by the phone’s own clock', () => {
    answer();
    expect(toPhoneReminderClock({ hour: 19, minute: 0 })).toEqual({ hour: 6, minute: 0 });
    process.env.TZ = 'Pacific/Kiritimati';
    expect(toPhoneReminderClock({ hour: 19, minute: 0 })).toEqual({ hour: 1, minute: 0 });
  });

  it('moves with a phone clock three hours fast, so it still rings at the real time', () => {
    vi.setSystemTime(SERVER_NOW + 3 * HOUR);
    answer();
    expect(toPhoneReminderClock({ hour: 19, minute: 0 })).toEqual({ hour: 9, minute: 0 });
  });
});

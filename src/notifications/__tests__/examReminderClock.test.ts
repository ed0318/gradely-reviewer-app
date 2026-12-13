import { beforeEach, describe, expect, it, vi } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { noteServerDate } from '@/lib/serverClock';
import { pinPhoneZone } from '@/testing/phoneZone';

const phone = vi.hoisted(() => ({
  scheduled: [] as Array<{ identifier: string; content: { data: unknown }; trigger: { date: Date } }>,
  nextId: 1,
}));

vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: vi.fn(async (request: { content: { data: unknown }; trigger: { date: Date } }) => {
    const identifier = `exam-${phone.nextId++}`;
    phone.scheduled.push({ identifier, ...request });
    return identifier;
  }),
  cancelScheduledNotificationAsync: vi.fn(async (identifier: string) => {
    phone.scheduled = phone.scheduled.filter((item) => item.identifier !== identifier);
  }),
  getAllScheduledNotificationsAsync: vi.fn(async () => phone.scheduled.map((item) => ({ ...item, content: item.content }))),
}));
vi.mock('../notificationPermission', () => ({ readNotificationPermission: async () => ({ isGranted: true, canAsk: false }) }));
vi.mock('../notificationChannels', () => ({ EXAM_REMINDER_CHANNEL: 'exams', setUpNotificationChannels: async () => undefined }));

const { scheduleExamReminder, cancelStaleExamReminders } = await import('../examReminders');

const SERVER_NOW = manilaEpoch(2026, 12, 13, 20, 0);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const EXAM_AT = manilaEpoch(2026, 12, 14, 19, 0);
const reminder = { attemptId: 'a1', examName: 'Algebra', itemCount: 20, scheduledAt: EXAM_AT, remindMinutesBefore: 30 };
const heldIds = () => phone.scheduled.map((item) => item.identifier);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  vi.setSystemTime(SERVER_NOW);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  phone.scheduled = [];
  phone.nextId = 1;
  return () => vi.useRealTimers();
});

/** The API answers with the server's real time while the phone's own clock reads `phoneAhead` more. */
function phoneRunsAhead(phoneAhead: number) {
  vi.setSystemTime(SERVER_NOW + phoneAhead);
  const at = performance.now();
  noteServerDate(new Date(SERVER_NOW).toUTCString(), at, at);
}

describe('an exam reminder on a phone whose clock is changed', () => {
  pinPhoneZone('Pacific/Kiritimati');

  it('is handed to the phone at the real time, whatever the phone’s zone', async () => {
    await scheduleExamReminder(reminder);
    expect(phone.scheduled[0].trigger.date.getTime()).toBe(EXAM_AT - 30 * 60_000);
  });

  it('is handed to the phone as the phone’s own reading when its clock is two days ahead', async () => {
    phoneRunsAhead(2 * DAY);
    await scheduleExamReminder(reminder);
    expect(Math.abs(phone.scheduled[0].trigger.date.getTime() - (EXAM_AT - 30 * 60_000 + 2 * DAY))).toBeLessThanOrEqual(1000);
  });

  it('is left alone while the phone’s clock is where it was', async () => {
    await scheduleExamReminder(reminder);
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual(['exam-1']);
  });

  it('is cancelled, to be set again, once the phone’s clock has moved against the server’s', async () => {
    await scheduleExamReminder(reminder);
    phoneRunsAhead(-DAY);
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual([]);
  });

  it('survives the network’s own jitter in the skew', async () => {
    await scheduleExamReminder(reminder);
    phoneRunsAhead(20_000);
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual(['exam-1']);
  });

  it('treats one set before the skew was kept as set with none', async () => {
    phone.scheduled.push({ identifier: 'old', content: { data: { kind: 'exam-reminder', attemptId: 'a1' } }, trigger: { date: new Date(EXAM_AT) } });
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual(['old']);
    phoneRunsAhead(HOUR);
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual([]);
  });

  it('leaves other notifications alone', async () => {
    phone.scheduled.push({ identifier: 'study', content: { data: { kind: 'study-reminder' } }, trigger: { date: new Date(EXAM_AT) } });
    phoneRunsAhead(HOUR);
    await cancelStaleExamReminders();
    expect(heldIds()).toEqual(['study']);
  });
});

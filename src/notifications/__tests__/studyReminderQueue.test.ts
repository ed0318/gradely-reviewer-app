import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pinPhoneZone } from '@/testing/phoneZone';
import { resetFakeFileSystem } from '../../features/backup/__tests__/fakeFileSystem';

const phone = vi.hoisted(() => ({
  scheduled: [] as Array<{ identifier: string; content: { data: unknown }; trigger: unknown }>,
  nextId: 1,
}));

vi.mock('@/features/notices/studyNotices', () => ({
  catchUpStudyNotices: vi.fn(async () => undefined),
  dropFutureStudyNotices: vi.fn(async () => undefined),
  keepStudyNoticesInStep: async (write: () => Promise<void>) => write(),
  moveStudyNotices: vi.fn(async () => undefined),
  startStudyNotices: vi.fn(async () => undefined),
  stopStudyNotices: vi.fn(async () => undefined),
}));
vi.mock('expo-file-system', () => import('../../features/backup/__tests__/fakeFileSystem'));
vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date' },
  scheduleNotificationAsync: vi.fn(async (request: { content: { data: unknown }; trigger: unknown }) => {
    const identifier = `note-${phone.nextId++}`;
    phone.scheduled.push({ identifier, ...request });
    return identifier;
  }),
  cancelScheduledNotificationAsync: vi.fn(async (identifier: string) => {
    phone.scheduled = phone.scheduled.filter((item) => item.identifier !== identifier);
  }),
  getAllScheduledNotificationsAsync: vi.fn(async () => phone.scheduled),
}));
vi.mock('../notificationPermission', () => ({ readNotificationPermission: async () => ({ isGranted: true, canAsk: false }) }));
vi.mock('../notificationChannels', () => ({ STUDY_REMINDER_CHANNEL: 'study-reminders', setUpNotificationChannels: vi.fn(async () => undefined) }));

const Notifications = await import('expo-notifications');
const { runReminderOp, reconcileStudyReminder } = await import('../studyReminder');
const { turnOnStudyReminder, turnOffStudyReminder, moveStudyReminder } = await import('@/features/study/studyReminderActions');
const { readStudySettings } = await import('@/features/study/studyFiles');

const heldIds = () => phone.scheduled.map((item) => item.identifier);
const flush = async () => {
  for (let turn = 0; turn < 20; turn++) await Promise.resolve();
};

/** The phone takes the next notification at once but answers only when the test lets it, so the caller has not yet saved the id. */
function holdNextSchedule() {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const original = vi.mocked(Notifications.scheduleNotificationAsync).getMockImplementation();
  vi.mocked(Notifications.scheduleNotificationAsync).mockImplementationOnce(async (request) => {
    const identifier = await original!(request);
    await gate;
    return identifier;
  });
  return release;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  phone.scheduled = [];
  phone.nextId = 1;
});

// These test the reminder's own bookkeeping: with the phone on Manila's clock, Manila's time is the phone's.
pinPhoneZone('Asia/Manila');

describe('changes to the daily reminder run one at a time', () => {
  it('a reconcile that starts while the reminder is being turned on does not cancel it', async () => {
    const release = holdNextSchedule();
    const turningOn = turnOnStudyReminder();
    await flush();
    const reconciling = reconcileStudyReminder();
    await flush();
    release();
    await Promise.all([turningOn, reconciling]);

    expect(heldIds()).toEqual(['note-1']);
    expect((await readStudySettings()).reminder).toMatchObject({ isOn: true, notificationId: 'note-1' });
  });

  it('turning it off right after turning it on leaves nothing scheduled and the switch off', async () => {
    const release = holdNextSchedule();
    const turningOn = turnOnStudyReminder();
    await flush();
    const turningOff = turnOffStudyReminder();
    release();
    await Promise.all([turningOn, turningOff]);

    expect(heldIds()).toEqual([]);
    expect((await readStudySettings()).reminder).toMatchObject({ isOn: false, notificationId: null });
  });

  it('moving the time while turning on ends with one reminder at the new time', async () => {
    const release = holdNextSchedule();
    const turningOn = turnOnStudyReminder();
    await flush();
    const moving = moveStudyReminder({ hour: 6, minute: 15 });
    release();
    await Promise.all([turningOn, moving]);

    expect(phone.scheduled).toHaveLength(1);
    expect(phone.scheduled[0].trigger).toMatchObject({ hour: 6, minute: 15 });
    expect((await readStudySettings()).reminder).toMatchObject({ isOn: true, hour: 6, minute: 15, notificationId: phone.scheduled[0].identifier });
  });

  it('keeps the order the changes were asked in, and a failed one does not stop the next', async () => {
    const order: string[] = [];
    const first = runReminderOp(async () => {
      await flush();
      order.push('first');
      throw new Error('boom');
    });
    const second = runReminderOp(async () => {
      order.push('second');
      return 'done';
    });
    await expect(first).rejects.toThrow('boom');
    await expect(second).resolves.toBe('done');
    expect(order).toEqual(['first', 'second']);
  });
});

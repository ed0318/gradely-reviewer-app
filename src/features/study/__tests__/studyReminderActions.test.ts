import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pinPhoneZone } from '@/testing/phoneZone';
import { resetFakeFileSystem } from '../../backup/__tests__/fakeFileSystem';

const phone = vi.hoisted(() => ({
  isGranted: true,
  scheduled: [] as Array<{ identifier: string; trigger: { hour: number; minute: number } }>,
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
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  scheduleNotificationAsync: vi.fn(async (request: { trigger: { hour: number; minute: number } }) => {
    const identifier = `note-${phone.nextId++}`;
    phone.scheduled.push({ identifier, trigger: request.trigger });
    return identifier;
  }),
  cancelScheduledNotificationAsync: vi.fn(async (identifier: string) => {
    phone.scheduled = phone.scheduled.filter((item) => item.identifier !== identifier);
  }),
  getAllScheduledNotificationsAsync: vi.fn(async () => phone.scheduled),
}));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: async () => ({ isGranted: phone.isGranted, canAsk: !phone.isGranted }) }));
vi.mock('@/notifications/notificationChannels', () => ({ STUDY_REMINDER_CHANNEL: 'study-reminders', setUpNotificationChannels: async () => undefined }));

const { moveStudyReminder, turnOffStudyReminder, turnOnStudyReminder } = await import('../studyReminderActions');
const { readStudySettings, saveStudySettings } = await import('../studyFiles');
const { DEFAULT_STUDY_SETTINGS } = await import('../studyFileParsing');

const heldTimes = () => phone.scheduled.map((item) => `${item.identifier}@${item.trigger.hour}:${item.trigger.minute}`);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  phone.isGranted = true;
  phone.scheduled = [];
  phone.nextId = 1;
});

// These test the reminder's own bookkeeping: with the phone on Manila's clock, Manila's time is the phone's.
pinPhoneZone('Asia/Manila');

describe('turning the daily reminder on', () => {
  it('schedules at the default 7:00 PM, saves it on, and keeps the id', async () => {
    expect(await turnOnStudyReminder()).toBe(true);
    expect(heldTimes()).toEqual(['note-1@19:0']);
    expect((await readStudySettings()).reminder).toEqual({ isOn: true, hour: 19, minute: 0, notificationId: 'note-1' });
  });

  it('is not saved as on when the phone refuses (no permission)', async () => {
    phone.isGranted = false;
    expect(await turnOnStudyReminder()).toBe(false);
    expect(heldTimes()).toEqual([]);
    expect((await readStudySettings()).reminder.isOn).toBe(false);
  });

  it('cancels a stale id first, so the phone never holds two', async () => {
    phone.scheduled = [{ identifier: 'old', trigger: { hour: 19, minute: 0 } }];
    await saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, reminder: { isOn: false, hour: 19, minute: 0, notificationId: 'old' } });
    await turnOnStudyReminder();
    expect(heldTimes()).toEqual(['note-1@19:0']);
  });

  it('rings at the time kept from the last time it was on', async () => {
    await saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, reminder: { isOn: false, hour: 6, minute: 30, notificationId: null } });
    await turnOnStudyReminder();
    expect(heldTimes()).toEqual(['note-1@6:30']);
  });
});

describe('turning the daily reminder off', () => {
  it('cancels the notification, clears the id and keeps the time', async () => {
    await saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, reminder: { isOn: false, hour: 6, minute: 30, notificationId: null } });
    await turnOnStudyReminder();
    await turnOffStudyReminder();
    expect(heldTimes()).toEqual([]);
    expect((await readStudySettings()).reminder).toEqual({ isOn: false, hour: 6, minute: 30, notificationId: null });
  });

  it('leaves the other settings alone', async () => {
    await saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, examDate: '2027-02-01', dailyGoal: 25, reminder: { isOn: true, hour: 8, minute: 0, notificationId: 'x' } });
    await turnOffStudyReminder();
    expect(await readStudySettings()).toMatchObject({ examDate: '2027-02-01', dailyGoal: 25 });
  });
});

describe('changing the reminder time', () => {
  it('cancels the old id and schedules the new time (one notification only)', async () => {
    await turnOnStudyReminder();
    await moveStudyReminder({ hour: 20, minute: 15 });
    expect(heldTimes()).toEqual(['note-2@20:15']);
    expect((await readStudySettings()).reminder).toEqual({ isOn: true, hour: 20, minute: 15, notificationId: 'note-2' });
  });

  it('only saves the time while the reminder is off', async () => {
    await moveStudyReminder({ hour: 5, minute: 0 });
    expect(heldTimes()).toEqual([]);
    expect((await readStudySettings()).reminder).toEqual({ isOn: false, hour: 5, minute: 0, notificationId: null });
  });

  it('keeps the reminder on with no id when scheduling fails, for the next app open to reconcile', async () => {
    await turnOnStudyReminder();
    phone.isGranted = false;
    await moveStudyReminder({ hour: 9, minute: 0 });
    expect((await readStudySettings()).reminder).toEqual({ isOn: true, hour: 9, minute: 0, notificationId: null });
    expect(heldTimes()).toEqual([]);
  });
});

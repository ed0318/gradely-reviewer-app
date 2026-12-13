import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pinPhoneZone } from '@/testing/phoneZone';
import { resetFakeFileSystem } from '../../features/backup/__tests__/fakeFileSystem';

const phone = vi.hoisted(() => ({
  isGranted: true,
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
vi.mock('../notificationPermission', () => ({ readNotificationPermission: async () => ({ isGranted: phone.isGranted, canAsk: !phone.isGranted }) }));
vi.mock('../notificationChannels', () => ({ STUDY_REMINDER_CHANNEL: 'study-reminders', setUpNotificationChannels: vi.fn(async () => undefined) }));

const Notifications = await import('expo-notifications');
const { STUDY_REMINDER_CHANNEL, scheduleStudyReminder, cancelStudyReminder, reconcileStudyReminder } = await import('../studyReminder');
const { readStudySettings, saveStudySettings, deleteAllStudyFiles } = await import('@/features/study/studyFiles');
const { DEFAULT_STUDY_SETTINGS } = await import('@/features/study/studyFileParsing');

const heldIds = () => phone.scheduled.map((item) => item.identifier);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  phone.isGranted = true;
  phone.scheduled = [];
  phone.nextId = 1;
});

// These test the reminder's own bookkeeping: with the phone on Manila's clock, Manila's time is the phone's.
pinPhoneZone('Asia/Manila');

describe('scheduling the daily reminder', () => {
  it('sets one repeating notification at the chosen time on the study channel', async () => {
    const id = await scheduleStudyReminder({ hour: 7, minute: 5 });
    expect(id).toBe('note-1');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(phone.scheduled[0].trigger).toEqual({ type: 'daily', hour: 7, minute: 5, channelId: 'study-reminders' });
    expect(phone.scheduled[0].content.data).toEqual({ kind: 'study-reminder', phoneHour: 7, phoneMinute: 5 });
    expect(STUDY_REMINDER_CHANNEL).toBe('study-reminders');
  });

  it('sets nothing and returns null without permission', async () => {
    phone.isGranted = false;
    expect(await scheduleStudyReminder({ hour: 7, minute: 0 })).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('returns null instead of throwing when the phone refuses', async () => {
    vi.mocked(Notifications.scheduleNotificationAsync).mockRejectedValueOnce(new Error('no'));
    expect(await scheduleStudyReminder({ hour: 7, minute: 0 })).toBeNull();
  });
});

describe('the reminder on a phone that is not on Manila’s clock', () => {
  const on = (overrides: Partial<{ hour: number; minute: number; notificationId: string | null }> = {}) => ({
    ...DEFAULT_STUDY_SETTINGS,
    reminder: { isOn: true, hour: 19, minute: 0, notificationId: null, ...overrides },
  });

  it('is given the hour and minute the phone reads at Manila’s time, and keeps them in the notification', async () => {
    process.env.TZ = 'America/New_York';
    await scheduleStudyReminder({ hour: 19, minute: 0 });
    expect(phone.scheduled[0].trigger).toEqual({ type: 'daily', hour: 6, minute: 0, channelId: 'study-reminders' });
    expect(phone.scheduled[0].content.data).toEqual({ kind: 'study-reminder', phoneHour: 6, phoneMinute: 0 });
  });

  it('is set again, at the new reading, once the phone’s zone has moved', async () => {
    process.env.TZ = 'America/New_York';
    const id = await scheduleStudyReminder({ hour: 19, minute: 0 });
    await saveStudySettings(on({ notificationId: id }));
    await reconcileStudyReminder();
    expect(heldIds()).toEqual([id]);

    process.env.TZ = 'Pacific/Kiritimati';
    await reconcileStudyReminder();
    expect(phone.scheduled).toHaveLength(1);
    expect(phone.scheduled[0].identifier).not.toBe(id);
    expect(phone.scheduled[0].trigger).toMatchObject({ hour: 1, minute: 0 });
    expect((await readStudySettings()).reminder.notificationId).toBe(phone.scheduled[0].identifier);
  });

  it('treats one set before the reading was kept as ringing at the saved time', async () => {
    process.env.TZ = 'Asia/Manila';
    phone.scheduled.push({ identifier: 'old', content: { data: { kind: 'study-reminder' } }, trigger: {} });
    await saveStudySettings(on({ notificationId: 'old' }));
    await reconcileStudyReminder();
    expect(heldIds()).toEqual(['old']);
    process.env.TZ = 'America/New_York';
    await reconcileStudyReminder();
    expect(phone.scheduled).toHaveLength(1);
    expect(phone.scheduled[0].identifier).not.toBe('old');
  });
});

describe('cancelling the daily reminder', () => {
  it('cancels by id', async () => {
    const id = await scheduleStudyReminder({ hour: 7, minute: 0 });
    await cancelStudyReminder(id);
    expect(heldIds()).toEqual([]);
  });

  it('ignores no id, and an id the phone refuses', async () => {
    await cancelStudyReminder(null);
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
    vi.mocked(Notifications.cancelScheduledNotificationAsync).mockRejectedValueOnce(new Error('gone'));
    await expect(cancelStudyReminder('note-9')).resolves.toBeUndefined();
  });
});

describe('reconciling the reminder with the settings', () => {
  const on = (overrides: Partial<{ hour: number; minute: number; notificationId: string | null }> = {}) => ({
    ...DEFAULT_STUDY_SETTINGS,
    reminder: { isOn: true, hour: 18, minute: 30, notificationId: null, ...overrides },
  });

  it('does nothing when it is off and the phone holds none', async () => {
    await reconcileStudyReminder();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(await readStudySettings()).toEqual(DEFAULT_STUDY_SETTINGS);
  });

  it('schedules it and saves the id when it is on and the phone holds none (after a backup restore)', async () => {
    await saveStudySettings(on({ notificationId: 'note-old' }));
    await reconcileStudyReminder();
    expect(heldIds()).toEqual(['note-1']);
    expect(phone.scheduled[0].trigger).toMatchObject({ hour: 18, minute: 30 });
    expect((await readStudySettings()).reminder).toEqual({ isOn: true, hour: 18, minute: 30, notificationId: 'note-1' });
  });

  it('leaves a reminder the phone already holds alone', async () => {
    const id = await scheduleStudyReminder({ hour: 18, minute: 30 });
    await saveStudySettings(on({ notificationId: id }));
    await reconcileStudyReminder();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(heldIds()).toEqual([id]);
  });

  it('cancels a second copy and keeps the one the settings name', async () => {
    const first = await scheduleStudyReminder({ hour: 18, minute: 30 });
    const second = await scheduleStudyReminder({ hour: 18, minute: 30 });
    await saveStudySettings(on({ notificationId: second }));
    await reconcileStudyReminder();
    expect(heldIds()).toEqual([second]);
    expect(heldIds()).not.toContain(first);
  });

  it('cancels copies and forgets the id when the reminder is off', async () => {
    const id = await scheduleStudyReminder({ hour: 18, minute: 30 });
    await saveStudySettings({ ...on({ notificationId: id }), reminder: { isOn: false, hour: 18, minute: 30, notificationId: id } });
    await reconcileStudyReminder();
    expect(heldIds()).toEqual([]);
    expect((await readStudySettings()).reminder.notificationId).toBeNull();
  });

  it('leaves other notifications (exam reminders) alone', async () => {
    phone.scheduled.push({ identifier: 'exam-1', content: { data: { kind: 'exam-reminder', attemptId: 'a' } }, trigger: {} });
    phone.scheduled.push({ identifier: 'nodata', content: { data: null }, trigger: {} });
    await saveStudySettings(on());
    await reconcileStudyReminder();
    expect(heldIds()).toEqual(['exam-1', 'nodata', 'note-1']);
  });

  it('keeps the switch on and the id empty when permission is gone, without writing again each launch', async () => {
    phone.isGranted = false;
    await saveStudySettings(on());
    await reconcileStudyReminder();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect((await readStudySettings()).reminder).toEqual({ isOn: true, hour: 18, minute: 30, notificationId: null });
  });

  it('cancels the new reminder when the student turned it off while it was being set', async () => {
    await saveStudySettings(on());
    vi.mocked(Notifications.scheduleNotificationAsync).mockImplementationOnce(async (request) => {
      const identifier = 'note-late';
      phone.scheduled.push({ identifier, ...(request as { content: { data: unknown }; trigger: unknown }) });
      await saveStudySettings(DEFAULT_STUDY_SETTINGS);
      return identifier;
    });
    await reconcileStudyReminder();
    expect(heldIds()).toEqual([]);
    expect((await readStudySettings()).reminder.isOn).toBe(false);
  });

  it('never throws, even when the phone does', async () => {
    await saveStudySettings(on());
    vi.mocked(Notifications.getAllScheduledNotificationsAsync).mockRejectedValueOnce(new Error('boom'));
    await expect(reconcileStudyReminder()).resolves.toBeUndefined();
  });

  it('has nothing to restore after a hand-over erase', async () => {
    await saveStudySettings(on());
    deleteAllStudyFiles();
    await reconcileStudyReminder();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

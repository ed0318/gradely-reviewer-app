import { beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ held: [] as Array<{ identifier: string; content: { data: unknown } }> }));

vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: vi.fn(async () => phone.held),
  cancelScheduledNotificationAsync: vi.fn(async (identifier: string) => {
    phone.held = phone.held.filter((item) => item.identifier !== identifier);
  }),
  cancelAllScheduledNotificationsAsync: vi.fn(async () => undefined),
}));
vi.mock('../notificationPermission', () => ({ readNotificationPermission: async () => ({ isGranted: true, canAsk: false }) }));
vi.mock('../notificationChannels', () => ({ EXAM_REMINDER_CHANNEL: 'exam-reminders', setUpNotificationChannels: vi.fn(async () => undefined) }));

const Notifications = await import('expo-notifications');
const { cancelHeldExamReminders } = await import('../examReminders');

const held = (identifier: string, data: unknown) => ({ identifier, content: { data } });
const heldIds = () => phone.held.map((item) => item.identifier);

describe('cancelHeldExamReminders (the level reset)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    phone.held = [];
  });

  it('cancels the exam reminders and keeps the daily study reminder', async () => {
    phone.held = [
      held('exam-1', { kind: 'exam-reminder', attemptId: 'a1', skew: 0 }),
      held('study-1', { kind: 'study-reminder', phoneHour: 18, phoneMinute: 30 }),
      held('exam-2', { kind: 'exam-reminder', attemptId: 'a2', skew: 0 }),
    ];
    await cancelHeldExamReminders();
    expect(heldIds()).toEqual(['study-1']);
    expect(Notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  });

  it('leaves notifications with no data or another kind alone', async () => {
    phone.held = [held('none', null), held('other', { kind: 'low-points' }), held('bare', {})];
    await cancelHeldExamReminders();
    expect(heldIds()).toEqual(['none', 'other', 'bare']);
  });

  it('does nothing when nothing is held', async () => {
    await cancelHeldExamReminders();
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('never throws when the phone refuses, so the erase goes on', async () => {
    vi.mocked(Notifications.getAllScheduledNotificationsAsync).mockRejectedValueOnce(new Error('denied'));
    await expect(cancelHeldExamReminders()).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalled();
  });
});

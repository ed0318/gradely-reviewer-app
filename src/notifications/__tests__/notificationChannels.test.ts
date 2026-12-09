import { describe, expect, it, vi } from 'vitest';

const setChannel = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-notifications', () => ({ setNotificationChannelAsync: setChannel, AndroidImportance: { HIGH: 4, DEFAULT: 3 } }));

describe('setUpNotificationChannels', () => {
  it('makes the exam, low points and study reminder channels on Android', async () => {
    const { setUpNotificationChannels, STUDY_REMINDER_CHANNEL } = await import('../notificationChannels');
    await setUpNotificationChannels();
    const ids = setChannel.mock.calls.map((call) => (call as unknown as [string])[0]);
    expect(ids).toEqual(['exam-reminders', 'low-points', 'study-reminders']);
    expect(STUDY_REMINDER_CHANNEL).toBe('study-reminders');
  });
});

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { POINTS_ACTIVITY_CHANNEL_DESCRIPTION, POINTS_ACTIVITY_CHANNEL_NAME } from '@/features/notices/noticeWords';

/** Android groups notifications into channels the student can mute one by one. iOS ignores all of this. */
export const EXAM_REMINDER_CHANNEL = 'exam-reminders';
export const LOW_POINTS_CHANNEL = 'low-points';
export const STUDY_REMINDER_CHANNEL = 'study-reminders';
/** Points sent to the student, or taken back. Its own channel so it can be muted alone; the id cannot be renamed later. */
export const POINTS_ACTIVITY_CHANNEL = 'points-activity';

let channelsReady: Promise<void> | null = null;

/**
 * Makes the channels, once per launch. Android 13 shows its permission prompt
 * only once a channel exists, so this runs before any permission request.
 */
export function setUpNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelsReady) {
    channelsReady = Promise.all([
      Notifications.setNotificationChannelAsync(EXAM_REMINDER_CHANNEL, {
        name: 'Exam reminders',
        description: 'Before an exam you scheduled starts.',
        importance: Notifications.AndroidImportance.HIGH,
      }),
      Notifications.setNotificationChannelAsync(LOW_POINTS_CHANNEL, {
        name: 'Low points',
        description: 'When your points run low.',
        importance: Notifications.AndroidImportance.DEFAULT,
      }),
      Notifications.setNotificationChannelAsync(STUDY_REMINDER_CHANNEL, {
        name: 'Study reminders',
        description: 'Your daily reminder to study.',
        importance: Notifications.AndroidImportance.DEFAULT,
      }),
      Notifications.setNotificationChannelAsync(POINTS_ACTIVITY_CHANNEL, {
        name: POINTS_ACTIVITY_CHANNEL_NAME,
        description: POINTS_ACTIVITY_CHANNEL_DESCRIPTION,
        importance: Notifications.AndroidImportance.DEFAULT,
      }),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        channelsReady = null;
        console.warn('[reviewer] notification channels not made', error);
      });
  }
  return channelsReady;
}

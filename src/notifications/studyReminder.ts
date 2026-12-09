import * as Notifications from 'expo-notifications';
import { readStudySettings, updateStudySettings } from '@/features/study/studyFiles';
import type { DailyReminder } from '@/features/study/studyTypes';
import { setUpNotificationChannels, STUDY_REMINDER_CHANNEL } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';

export { STUDY_REMINDER_CHANNEL };

/**
 * The daily study reminder: one repeating local notification at the time the
 * student chose, on the phone's own clock (a repeating notification cannot use
 * server time). Everything that touches `expo-notifications` for it is here.
 * Its id is kept in the study settings, so changing the time or turning it off
 * can cancel it.
 */

/** The route data a tap on the reminder carries: it opens Home. */
export type StudyReminderData = { kind: 'study-reminder' };

// Fixed text on purpose: a repeating notification cannot know the count, the streak or the exam date.
const REMINDER_TITLE = 'Time to study';
const REMINDER_BODY = 'Answer a few questions or go through some flashcards. You set this reminder in Settings.';

let lastReminderOp: Promise<unknown> = Promise.resolve();

/**
 * Runs one change to the reminder after every earlier one has finished. Turning it on,
 * turning it off, moving the time and reconcile (at app open, on every return to the
 * app, after a restore) each read the saved settings, then change the phone, then save.
 * Interleaved, one could cancel what another just scheduled, as when the iOS permission
 * prompt closes and the app comes back to the front. A failed step does not stop the next.
 */
export function runReminderOp<T>(operation: () => Promise<T>): Promise<T> {
  const result = lastReminderOp.then(operation);
  lastReminderOp = result.catch(() => undefined);
  return result;
}

/**
 * Schedules the daily reminder and returns its id, or null when the phone will
 * not show notifications or scheduling failed. Never throws.
 */
export async function scheduleStudyReminder(time: { hour: number; minute: number }): Promise<string | null> {
  try {
    if (!(await readNotificationPermission()).isGranted) return null;
    await setUpNotificationChannels();
    const data: StudyReminderData = { kind: 'study-reminder' };
    return await Notifications.scheduleNotificationAsync({
      content: { title: REMINDER_TITLE, body: REMINDER_BODY, data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute, channelId: STUDY_REMINDER_CHANNEL },
    });
  } catch (error) {
    console.warn('[reviewer] study reminder not scheduled', error);
    return null;
  }
}

/** Cancels the reminder by id. An id the phone no longer holds, or none, is ignored. */
export async function cancelStudyReminder(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn('[reviewer] study reminder not cancelled', error);
  }
}

async function listHeldStudyReminderIds(): Promise<string[]> {
  const held = await Notifications.getAllScheduledNotificationsAsync();
  return held.filter((request) => (request.content.data as Partial<StudyReminderData> | null)?.kind === 'study-reminder').map((request) => request.identifier);
}

function isSameReminderTime(first: DailyReminder, second: DailyReminder): boolean {
  return first.isOn === second.isOn && first.hour === second.hour && first.minute === second.minute;
}

/**
 * Makes the phone hold exactly the reminder the settings ask for: at app open,
 * and after a backup restore (which cancels every notification). When it is on
 * and the phone does not hold it, it is scheduled again and the new id saved.
 * When it is off, or the phone holds a second copy, the extras are cancelled.
 * Never throws.
 */
export function reconcileStudyReminder(): Promise<void> {
  return runReminderOp(reconcileNow);
}

async function reconcileNow(): Promise<void> {
  try {
    const { reminder } = await readStudySettings();
    const heldIds = await listHeldStudyReminderIds();
    const keptId = reminder.isOn && reminder.notificationId && heldIds.includes(reminder.notificationId) ? reminder.notificationId : null;
    for (const heldId of heldIds) if (heldId !== keptId) await cancelStudyReminder(heldId);
    if (!reminder.isOn) {
      if (reminder.notificationId) await updateStudySettings((current) => (current.reminder.isOn ? current : { ...current, reminder: { ...current.reminder, notificationId: null } }));
      return;
    }
    if (keptId) return;

    const notificationId = await scheduleStudyReminder(reminder);
    if (notificationId === null && reminder.notificationId === null) return;
    // The student may have changed or switched it off while this ran; then the new one is not wanted.
    const saved = await updateStudySettings((current) =>
      isSameReminderTime(current.reminder, reminder) ? { ...current, reminder: { ...current.reminder, notificationId } } : current,
    );
    if (notificationId && saved.reminder.notificationId !== notificationId) await cancelStudyReminder(notificationId);
  } catch (error) {
    console.warn('[reviewer] study reminder not reconciled', error);
  }
}

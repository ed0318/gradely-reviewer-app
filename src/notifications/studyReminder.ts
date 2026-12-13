import * as Notifications from 'expo-notifications';
import { readStudySettings, updateStudySettings } from '@/features/study/studyFiles';
import { catchUpStudyNotices, dropFutureStudyNotices, keepStudyNoticesInStep, startStudyNotices } from '@/features/notices/studyNotices';
import { STUDY_NOTICE_BODY, STUDY_NOTICE_TITLE } from '@/features/notices/noticeWords';
import type { DailyReminder } from '@/features/study/studyTypes';
import { setUpNotificationChannels, STUDY_REMINDER_CHANNEL } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';
import { toPhoneReminderClock } from './phoneReminderTime';

export { STUDY_REMINDER_CHANNEL };

/**
 * The daily study reminder: one repeating local notification at the Manila time
 * the student chose. A repeating notification can only be told an hour and a
 * minute on the phone's own clock, so it is given the phone's own reading of
 * the next real Manila occurrence (`toPhoneReminderClock`), which holds
 * whatever zone the phone is in and however far its clock is off. The reading
 * is kept in the notification's data, and the reconcile that runs at every
 * open, return to the front and clock change sets it again when the phone's
 * reading of Manila's time has moved. Everything that touches
 * `expo-notifications` for it is here. Its id is kept in the study settings, so
 * changing the time or turning it off can cancel it.
 */

/** The route data a tap on the reminder carries: it opens Home. */
export type StudyReminderData = { kind: 'study-reminder'; phoneHour: number; phoneMinute: number };

// Fixed text on purpose: a repeating notification cannot know the count, the streak or the exam date.
// The words live in `noticeWords.ts`, so the Notifications list shows exactly what rang.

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
    const phone = toPhoneReminderClock(time);
    const data: StudyReminderData = { kind: 'study-reminder', phoneHour: phone.hour, phoneMinute: phone.minute };
    return await Notifications.scheduleNotificationAsync({
      content: { title: STUDY_NOTICE_TITLE, body: STUDY_NOTICE_BODY, data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: phone.hour, minute: phone.minute, channelId: STUDY_REMINDER_CHANNEL },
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

/** The study reminders the phone holds, with the clock time each rings at on the phone (absent: set before it was kept, so it rings at the saved time). */
async function listHeldStudyReminders(): Promise<Array<{ id: string; phoneHour?: number; phoneMinute?: number }>> {
  const held = await Notifications.getAllScheduledNotificationsAsync();
  return held
    .map((request) => ({ id: request.identifier, data: request.content.data as Partial<StudyReminderData> | null }))
    .filter(({ data }) => data?.kind === 'study-reminder')
    .map(({ id, data }) => ({ id, phoneHour: data?.phoneHour, phoneMinute: data?.phoneMinute }));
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
    const held = await listHeldStudyReminders();
    // Held but ringing at the wrong real time: the phone's clock or zone moved since it was set.
    const phone = toPhoneReminderClock(reminder);
    const named = reminder.isOn && reminder.notificationId ? held.find((item) => item.id === reminder.notificationId) : undefined;
    const isStale = named !== undefined && ((named.phoneHour ?? reminder.hour) !== phone.hour || (named.phoneMinute ?? reminder.minute) !== phone.minute);
    const keptId = named && !isStale ? named.id : null;
    // What rang until now is logged before the reminder is set again at its new time.
    if (isStale && (await readNotificationPermission()).isGranted) await keepStudyNoticesInStep(() => catchUpStudyNotices(reminder));
    for (const item of held) if (item.id !== keptId) await cancelStudyReminder(item.id);
    if (!reminder.isOn) {
      if (reminder.notificationId) await updateStudySettings((current) => (current.reminder.isOn ? current : { ...current, reminder: { ...current.reminder, notificationId: null } }));
      await keepStudyNoticesInStep(() => dropFutureStudyNotices());
      return;
    }
    if (keptId) {
      // The phone holds it, so it rang on each day since the last row; skipped while notifications are not allowed (it did not ring).
      if ((await readNotificationPermission()).isGranted) await keepStudyNoticesInStep(() => catchUpStudyNotices(reminder));
      return;
    }

    const notificationId = await scheduleStudyReminder(reminder);
    if (notificationId === null && reminder.notificationId === null) return;
    // The student may have changed or switched it off while this ran; then the new one is not wanted.
    const saved = await updateStudySettings((current) =>
      isSameReminderTime(current.reminder, reminder) ? { ...current, reminder: { ...current.reminder, notificationId } } : current,
    );
    if (notificationId && saved.reminder.notificationId !== notificationId) await cancelStudyReminder(notificationId);
    // Scheduled afresh (it was not held): only the next occurrence is logged, never the time it was missing.
    else if (notificationId) await keepStudyNoticesInStep(() => startStudyNotices(reminder));
  } catch (error) {
    console.warn('[reviewer] study reminder not reconciled', error);
  }
}

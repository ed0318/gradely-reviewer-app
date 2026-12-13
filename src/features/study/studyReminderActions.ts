import { keepStudyNoticesInStep, moveStudyNotices, startStudyNotices, stopStudyNotices } from '@/features/notices/studyNotices';
import { cancelStudyReminder, runReminderOp, scheduleStudyReminder } from '@/notifications/studyReminder';
import { readStudySettings, updateStudySettings } from './studyFiles';

/**
 * The three things a student does to the daily reminder, in Settings. The
 * notification and the saved settings move together: the old id is always
 * cancelled before a new one is scheduled, so the phone never holds two. The
 * saved time is kept when the reminder is switched off, so switching it back on
 * rings at the same time. Callers have the phone's permission before turning on.
 * Each one runs in the reminder queue, after any earlier change or reconcile.
 */

/** Schedules at the saved time. False when the phone would not take it; then the switch is not saved as on. */
export function turnOnStudyReminder(): Promise<boolean> {
  return runReminderOp(turnOnNow);
}

async function turnOnNow(): Promise<boolean> {
  const { reminder } = await readStudySettings();
  await cancelStudyReminder(reminder.notificationId);
  const notificationId = await scheduleStudyReminder(reminder);
  if (notificationId === null) return false;
  await updateStudySettings((current) => ({ ...current, reminder: { ...current.reminder, isOn: true, notificationId } }));
  await keepStudyNoticesInStep(() => startStudyNotices(reminder));
  return true;
}

/** Cancels the notification and keeps the time. */
export function turnOffStudyReminder(): Promise<void> {
  return runReminderOp(turnOffNow);
}

async function turnOffNow(): Promise<void> {
  const { reminder } = await readStudySettings();
  await cancelStudyReminder(reminder.notificationId);
  await updateStudySettings((current) => ({ ...current, reminder: { ...current.reminder, isOn: false, notificationId: null } }));
  if (reminder.isOn) await keepStudyNoticesInStep(() => stopStudyNotices(reminder));
}

/** Saves the time. When the reminder is on, the old notification is cancelled and one at the new time is scheduled. */
export function moveStudyReminder(time: { hour: number; minute: number }): Promise<void> {
  return runReminderOp(() => moveNow(time));
}

async function moveNow(time: { hour: number; minute: number }): Promise<void> {
  const { reminder } = await readStudySettings();
  if (!reminder.isOn) {
    await updateStudySettings((current) => ({ ...current, reminder: { ...current.reminder, ...time } }));
    return;
  }
  await cancelStudyReminder(reminder.notificationId);
  // A failed schedule keeps the reminder on with no id; the next app open reconciles it.
  const notificationId = await scheduleStudyReminder(time);
  await updateStudySettings((current) => ({ ...current, reminder: { ...current.reminder, ...time, notificationId } }));
  await keepStudyNoticesInStep(notificationId === null ? () => stopStudyNotices(reminder) : () => moveStudyNotices(reminder, time));
}

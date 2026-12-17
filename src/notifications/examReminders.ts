import * as Notifications from 'expo-notifications';
import { computeReminderAt } from '@/features/exams/scheduleTimes';
import { clockSkew, serverNow } from '@/lib/serverClock';
import { describeExamNoticeBody, EXAM_NOTICE_TITLE } from '@/features/notices/noticeWords';
import { EXAM_REMINDER_CHANNEL, setUpNotificationChannels } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';
import { STALE_SKEW_MS, toPhoneReminderDate } from './phoneReminderTime';

/**
 * A local reminder for a scheduled exam: one notification at the start time
 * minus the minutes the student chose, at the real instant (the server's clock)
 * handed to the phone as the phone's own reading of it. Everything that touches
 * `expo-notifications` for exams is here. The notification's id is kept on the
 * attempt, so rescheduling or deleting can cancel it.
 */

/** What a reminder needs to say, and when. */
export type ExamReminder = {
  attemptId: string;
  examName: string;
  itemCount: number;
  scheduledAt: number;
  remindMinutesBefore: number;
};

/** The route data a tap on the reminder carries. */
/** `skew` is how far ahead the phone's clock ran when it was set: a reminder is held at the wrong time once that moves. */
export type ExamReminderData = { kind: 'exam-reminder'; attemptId: string; skew: number };

/**
 * Schedules the reminder and returns its id, or null when none was needed (no
 * minutes chosen, or the moment has passed) or the phone will not show
 * notifications. Never throws: a reminder that cannot be set must not stop an
 * exam being made.
 */
export async function scheduleExamReminder(reminder: ExamReminder, now: number = serverNow()): Promise<string | null> {
  const fireAt = computeReminderAt(reminder.scheduledAt, reminder.remindMinutesBefore, now);
  if (fireAt === null) return null;
  try {
    if (!(await readNotificationPermission()).isGranted) return null;
    await setUpNotificationChannels();
    const data: ExamReminderData = { kind: 'exam-reminder', attemptId: reminder.attemptId, skew: clockSkew() };
    return await Notifications.scheduleNotificationAsync({
      content: { title: EXAM_NOTICE_TITLE, body: describeExamNoticeBody(reminder.examName, reminder.itemCount, reminder.remindMinutesBefore), data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: toPhoneReminderDate(fireAt), channelId: EXAM_REMINDER_CHANNEL },
    });
  } catch (error) {
    console.warn('[reviewer] reminder not scheduled', error);
    return null;
  }
}

/** Cancels reminders by id. Ids the phone no longer holds are ignored. */
export async function cancelExamReminders(notificationIds: readonly string[]): Promise<void> {
  for (const notificationId of notificationIds) {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch (error) {
      console.warn('[reviewer] reminder not cancelled', error);
    }
  }
}

/** Ids the phone is holding right now. */
export async function listHeldReminderIds(): Promise<Set<string>> {
  const held = await Notifications.getAllScheduledNotificationsAsync();
  return new Set(held.map((request) => request.identifier));
}

/**
 * Cancels the exam reminders the phone holds at the wrong real time: the phone's
 * clock was changed after they were set (or first measured wrong), so each would
 * ring early or late. The reconcile that follows sets them again. Never throws.
 */
export async function cancelStaleExamReminders(): Promise<void> {
  try {
    const skew = clockSkew();
    const held = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of held) {
      const data = request.content.data as Partial<ExamReminderData> | null;
      if (data?.kind !== 'exam-reminder') continue;
      // A reminder set before the skew was kept was handed over as it was: a skew of nothing.
      if (Math.abs((typeof data.skew === 'number' ? data.skew : 0) - skew) > STALE_SKEW_MS) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  } catch (error) {
    console.warn('[reviewer] stale reminders not cancelled', error);
  }
}

/**
 * Cancels the exam reminders and nothing else: the level reset erases the exams, but the daily study reminder (and
 * any other notification this app holds) is the person's setting and keeps ringing. Never throws.
 */
export async function cancelHeldExamReminders(): Promise<void> {
  try {
    const held = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of held) {
      const data = request.content.data as Partial<ExamReminderData> | null;
      if (data?.kind === 'exam-reminder') await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  } catch (error) {
    console.warn('[reviewer] exam reminders not cleared', error);
  }
}

/** Cancels every reminder this app holds: a hand-over erases the owner's exams, and their reminders must not ring for the next person. */
export async function cancelAllExamReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[reviewer] reminders not cleared', error);
  }
}

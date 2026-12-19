import { describePoints } from '@/features/points/pointWords';
import { BELOW_ZERO_ALERT_BODY, BELOW_ZERO_ALERT_TITLE, isBalanceBelowZero } from '@/features/points/refundWords';
import { UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';

/**
 * Every word a notification says, in one place: what the phone shows and what
 * the Notifications list stores are built here, so the two never differ.
 * Wording is the spec's Copy section (reviewer-notifications.md). Every amount
 * goes through `describePoints` with its absolute value ("1 point", "0.25 points").
 */

export const STUDY_NOTICE_TITLE = 'Time to study';
export const STUDY_NOTICE_BODY = 'Answer a few questions or go through some flashcards. You set this reminder in Settings.';

export const EXAM_NOTICE_TITLE = 'Time to review';

/** "Science quiz starts in 5 min · 10 items", or "starts now" for a reminder set to 0 minutes. */
export function describeExamNoticeBody(examName: string, itemCount: number, remindMinutesBefore: number): string {
  const items = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  return remindMinutesBefore === 0 ? `${examName} starts now · ${items}` : `${examName} starts in ${remindMinutesBefore} min · ${items}`;
}

/** The low-points alert: "You have 5 points left" while there are points, a plain below-zero line after a refund (no "−30 points left"). */
export function describeLowPointsAlert(balanceUnits: number): { title: string; body: string } {
  if (isBalanceBelowZero(balanceUnits)) return { title: BELOW_ZERO_ALERT_TITLE, body: BELOW_ZERO_ALERT_BODY };
  return { title: 'Running low on points', body: `You have ${describePoints(balanceUnits)} left. 1 exam item costs ${describePoints(UNITS_PER_EXAM_ITEM)}.` };
}

const DELETED_ACCOUNT = 'a deleted account';

export const POINTS_RECEIVED_TITLE = 'Points received';
export const POINTS_TAKEN_BACK_TITLE = 'Points taken back';
export const WELCOME_POINTS_TITLE = 'Welcome points';

/** "You got 100 points to start. Each exam item costs 0.25 points." */
export function describeWelcomePointsBody(units: number): string {
  return `You got ${describePoints(Math.abs(units))} to start. Each exam item costs ${describePoints(UNITS_PER_EXAM_ITEM)}.`;
}

/** "Ben C. sent you 50 points." A sender with no account any more reads as "A deleted account". */
export function describePointsReceivedBody(senderName: string | null, units: number): string {
  return `${senderName ?? 'A deleted account'} sent you ${describePoints(Math.abs(units))}.`;
}

/** A buyer's refund took points back from the account they had been sent to. */
export function describeClawbackBody(buyerName: string | null, units: number): string {
  return `${describePoints(Math.abs(units))} taken back because the purchase by ${buyerName ?? DELETED_ACCOUNT} was refunded.`;
}

/** The person's own purchase was refunded. */
export function describeOwnRefundBody(units: number): string {
  return `${describePoints(Math.abs(units))} taken back because your purchase was refunded.`;
}

/** The Notifications screen. */
export const NOTIFICATIONS_SCREEN = {
  eyebrow: 'LAST 30 DAYS · ON THIS PHONE',
  title: 'Notifications',
  back: 'Back',
  clear: 'Clear all',
  searchPlaceholder: 'Exam, sender or points',
  emptyTitle: 'No notifications',
  emptySubtitle: 'Reminders and points updates show up here.',
  noMatchSubtitle: 'Search looks at exam names, sender names and the text of each notification.',
  clearConfirmTitle: 'Clear all notifications?',
  clearConfirmMessage: 'This empties the list on this phone. Reminders still to come are kept.',
  clearConfirmCancel: 'Cancel',
  clearConfirmAction: 'Clear all',
  today: 'Today',
  yesterday: 'Yesterday',
} as const;

export const describeNoMatchTitle = (search: string): string => `Nothing matches “${search}”`;

/** What a screen reader says for a row: "New. " only while unread. */
export function describeNoticeSpoken(notice: { title: string; body: string; isRead: boolean }, time: string): string {
  return `${notice.isRead ? '' : 'New. '}${notice.title}. ${notice.body}. ${time}`;
}

/** The bell beside the profile picture and Settings' "All notifications" row. */
export const BELL_LABEL = 'Notifications';
export const describeBellLabel = (newCount: number): string => (newCount > 0 ? `Notifications, ${newCount} new` : BELL_LABEL);
export const describeBellBadge = (newCount: number): string => (newCount > 9 ? '9+' : String(newCount));

export const SETTINGS_NOTIFICATIONS_LABEL = 'All notifications';
export const describeSettingsNotificationsValue = (newCount: number): string => (newCount > 0 ? `${newCount} new` : 'None new');

/** The Android channel for points updates that ring (the id cannot be renamed later). */
export const POINTS_ACTIVITY_CHANNEL_NAME = 'Points activity';
export const POINTS_ACTIVITY_CHANNEL_DESCRIPTION = 'When someone sends you points or points are taken back.';

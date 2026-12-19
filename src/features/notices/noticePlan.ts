import type { PointTransaction } from '@/api/points';
import type { NewNotice } from '@/db/records';
import { NOTICE_KEEP_MS } from '@/db/repositories/notices';
import { computeReminderAt } from '@/features/exams/scheduleTimes';
import { manilaEpoch, manilaParts } from '@/lib/manilaDay';
import { toManilaDay } from '@/features/study/studyCalendar';
import {
  describeClawbackBody,
  describeExamNoticeBody,
  describeLowPointsAlert,
  describeOwnRefundBody,
  describePointsReceivedBody,
  EXAM_NOTICE_TITLE,
  POINTS_RECEIVED_TITLE,
  POINTS_TAKEN_BACK_TITLE,
  STUDY_NOTICE_BODY,
  STUDY_NOTICE_TITLE,
  WELCOME_POINTS_TITLE,
  describeWelcomePointsBody,
} from './noticeWords';
import { examNoticeUrl, HOME_NOTICE_URL, POINTS_HISTORY_NOTICE_URL, POINTS_NOTICE_URL } from './noticeRoutes';

/**
 * What goes into the Notifications log, worked out with no phone and no
 * database: the daily study occurrences, an exam reminder, the low-points
 * alert and the points updates found in history. Pure, so it is tested.
 */

/** The longest gap worth walking: the log keeps 30 days, so older occurrences would only be deleted again. */
const MAX_WALK_DAYS = 32;

export const studyNoticeId = (epochMs: number): string => `study:${toManilaDay(epochMs)}`;

function buildStudyNotice(fireAt: number): NewNotice {
  return { id: studyNoticeId(fireAt), kind: 'study', title: STUDY_NOTICE_TITLE, body: STUDY_NOTICE_BODY, url: HOME_NOTICE_URL, fireAt, readAt: null };
}

/**
 * The daily study reminder's occurrences to log, at the reminder's time on Manila's clock.
 *
 * With `afterFireAt` (the newest study row already logged): one row for each day after it, up to and
 * including the next occurrence still to come, so a few days away from the app leave a row for each day.
 * Nothing when that newest row is itself still to come. With `afterFireAt` null (the reminder was just
 * turned on or moved, or nothing is logged yet): only the next occurrence, never a backfill.
 * Occurrences older than 30 days are never planned.
 */
export function planStudyOccurrences(reminder: { hour: number; minute: number }, afterFireAt: number | null, now: number): NewNotice[] {
  if (afterFireAt !== null && afterFireAt > now) return [];
  const lowerBound = afterFireAt === null ? now : Math.max(afterFireAt, now - NOTICE_KEEP_MS);
  const walkStart = manilaParts(lowerBound);
  const notices: NewNotice[] = [];
  for (let dayOffset = 0; dayOffset <= MAX_WALK_DAYS; dayOffset += 1) {
    // Built from calendar parts, so a month or year end rolls over by itself.
    const fireAt = manilaEpoch(walkStart.year, walkStart.month, walkStart.day + dayOffset, reminder.hour, reminder.minute);
    if (fireAt <= lowerBound) continue;
    notices.push(buildStudyNotice(fireAt));
    if (fireAt > now) break;
  }
  return notices;
}

export type ExamNoticeInput = { notificationId: string; attemptId: string; examName: string; itemCount: number; remindMinutesBefore: number; fireAt: number };

export const examNoticeIdFor = (notificationId: string): string => `exam:${notificationId}`;

/** The row for an exam reminder that is set: due at `fireAt`, with the words the phone will show. */
export function describeExamNotice(input: ExamNoticeInput): NewNotice {
  return {
    id: examNoticeIdFor(input.notificationId),
    kind: 'exam',
    title: EXAM_NOTICE_TITLE,
    body: describeExamNoticeBody(input.examName, input.itemCount, input.remindMinutesBefore),
    url: examNoticeUrl(input.attemptId),
    fireAt: input.fireAt,
    readAt: null,
  };
}

/** What an exam reminder is about, as `ExamReminder` carries it. */
export type ExamReminderFacts = { attemptId: string; examName: string; itemCount: number; scheduledAt: number; remindMinutesBefore: number };

/** The row for a reminder just set under `notificationId`; null when it asks for none or would already be past (the phone sets none either). */
export function planExamNotice(reminder: ExamReminderFacts, notificationId: string, now: number): NewNotice | null {
  const fireAt = computeReminderAt(reminder.scheduledAt, reminder.remindMinutesBefore, now);
  return fireAt === null ? null : describeExamNotice({ ...reminder, notificationId, fireAt });
}

/** The row for a low-points alert that just rang. */
export function describeLowPointsNotice(noticeId: string, balanceUnits: number, now: number): NewNotice {
  const { title, body } = describeLowPointsAlert(balanceUnits);
  return { id: noticeId, kind: 'low_points', title, body, url: POINTS_NOTICE_URL, fireAt: now, readAt: null };
}

export const pointsNoticeId = (transactionId: number): string => `points:${transactionId}`;

function describePointEvent(event: PointTransaction, now: number): NewNotice | null {
  const base = { id: pointsNoticeId(event.id), url: POINTS_HISTORY_NOTICE_URL, fireAt: now, readAt: null };
  if (event.type === 'transfer_in') {
    return { ...base, kind: 'points_received', title: POINTS_RECEIVED_TITLE, body: describePointsReceivedBody(event.counterpartyName, event.units) };
  }
  if (event.type === 'transfer_clawback') {
    return { ...base, kind: 'points_taken_back', title: POINTS_TAKEN_BACK_TITLE, body: describeClawbackBody(event.counterpartyName, event.units) };
  }
  // The sign-up gift: the first notice a new person sees. A row of 0 gave nothing.
  if (event.type === 'welcome_bonus' && event.units > 0) {
    return { ...base, kind: 'points_received', title: WELCOME_POINTS_TITLE, body: describeWelcomePointsBody(event.units) };
  }
  // A refund of 0 (the whole pack had been sent on) or a positive one took nothing back.
  if (event.type === 'refund' && event.units < 0) {
    return { ...base, kind: 'points_taken_back', title: POINTS_TAKEN_BACK_TITLE, body: describeOwnRefundBody(event.units) };
  }
  return null;
}

function isOlderThanKeep(createdAt: string | null, now: number): boolean {
  if (createdAt === null) return false;
  const createdMs = Date.parse(createdAt);
  return !Number.isNaN(createdMs) && createdMs < now - NOTICE_KEEP_MS;
}

/**
 * The points updates in an answer from `/points/transactions` that have no notice yet.
 *
 * `watermark` is the highest transaction id already handled. The first look (null) sets it and logs only
 * the welcome gift (a new person's first notice), so the transfers from before this feature never flood the
 * list. Every row above a set watermark is handled whatever its type; welcome, received, taken-back and
 * negative-refund rows become unread notices due `now` (the moment they were found), unless the transaction
 * itself is over 30 days old. `nextWatermark` is null when it stays.
 */
export function noticesFromPointEvents(events: PointTransaction[], watermark: number | null, now: number): { notices: NewNotice[]; nextWatermark: number | null } {
  if (events.length === 0) return { notices: [], nextWatermark: null };
  const highestId = events.reduce((highest, event) => Math.max(highest, event.id), Number.NEGATIVE_INFINITY);
  const isFirstLook = watermark === null;
  const notices: NewNotice[] = [];
  for (const event of events) {
    if (isFirstLook ? event.type !== 'welcome_bonus' : event.id <= watermark) continue;
    if (isOlderThanKeep(event.createdAt, now)) continue;
    const notice = describePointEvent(event, now);
    if (notice) notices.push(notice);
  }
  return { notices, nextWatermark: isFirstLook || highestId > watermark ? highestId : null };
}

/**
 * A notification's own date in epoch ms. iOS reports seconds and Android milliseconds; nothing real is
 * in milliseconds below 1e11 (1973) or in seconds above it (year 5138).
 */
export function readNotificationDateMs(date: number): number {
  return date < 1e11 ? date * 1000 : date;
}

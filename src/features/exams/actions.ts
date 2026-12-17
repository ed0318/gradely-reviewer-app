import type { SQLiteDatabase } from 'expo-sqlite';
import { chargeExam } from '@/api/points';
import { canReachServer } from '@/api/serverReachability';
import { openDatabase, queueWrite } from '@/db/client';
import {
  completeChargedAttempt,
  discardChargingAttempt,
  discardUnconfirmedAttempt,
  findChargingRetake,
  insertChargingAttempt,
  listAttemptAnswers,
  listAttemptNotificationIds,
  listAttemptQuestions,
  listChargingAttemptIds,
  listRemindableAttempts,
  markChargeAttempted,
  markChargeUnconfirmed,
  saveAttemptNotificationId,
} from '@/db/repositories/attempts';
import { deleteExam, getAttemptWithExam, insertChargingExam, repriceUnsentExam } from '@/db/repositories/exams';
import { countQuestionsByTopic, listQuestionIdsByTopic, listQuestionsByIds } from '@/db/repositories/questions';
import { findTopicTemplateId } from '@/db/repositories/templateQuestionReads';
import type { AttemptQuestion, Exam, ExamAttempt, NewNotice } from '@/db/records';
import { forgetExamNotices, recordExamNotice } from '@/features/notices/examNotices';
import { announceNoticesChanged, writeNotices } from '@/features/notices/noticeLog';
import { planExamNotice } from '@/features/notices/noticePlan';
import { checkLowPoints } from '@/features/points/actions';
import { calculateExamCostUnits, findMaxExamItems, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { createId } from '@/lib/ids';
import { updateQueryData } from '@/lib/query/queryInvalidation';
import { cancelExamReminders, cancelStaleExamReminders, listHeldReminderIds, scheduleExamReminder } from '@/notifications/examReminders';
import { isChargeStillPending, settleCharge, type AttemptCheck, type ChargeOutcome, type ChargePorts, type PendingCharge, type PreparedCharge } from './chargeFlow';
import { describeNotMade, noteNotMade } from './notMadeNotices';
import { removeExamFromList } from './cache';
import { announceExamsChanged } from './examsChangeSignal';
import { examsQueryKeys } from './examsQueryKeys';
import { arrangeAttemptQuestions, draftFromAttemptQuestion, draftFromTopicQuestion, pickQuestionIds, type QuestionDraft, type RandomSource } from './pickExamQuestions';
import { resolveRetakeScope, type RetakeScope } from './retakeScope';
import { findFlaggedQuestions, findMissedQuestions } from './scoreAttempt';
import { computeReminderAt } from './scheduleTimes';
import { logAction } from '@/devLog/actionLog';
import { serverNow } from '@/lib/serverClock';

/**
 * Making an exam or a retake: save the attempt as `charging`, settle the charge
 * with the server (see `chargeFlow.ts`), and finish the exam once it is paid.
 * Points are the server's; this only asks and records its answer.
 */

export type NewExamPlan = {
  examName: string;
  topicId: string;
  itemCount: number;
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  /** Null: start right away. */
  schedule: { scheduledAt: number; remindMinutesBefore: number | null } | null;
};

export type RetakeMode = 'shuffled' | 'missed' | 'flagged';
export type RetakePlan = { sourceAttemptId: string; mode: RetakeMode };

/**
 * What saving a retake gives back: the charge to settle, null when there is
 * nothing to retake, or a sign that the other kind of retake of the same
 * attempt (shuffled or flagged) is still waiting to be charged.
 */
export type SavedRetake = PendingCharge | null | { kind: 'other_retake_waiting' };

export type ChargeRunOptions = {
  /** Told the server's balance (and what of it can be sent) the moment it reports one. */
  onBalance: (balanceUnits: number, sendableUnits?: number) => void;
  signal?: AbortSignal;
  /** Picks and shuffles the questions when the exam is built. The app leaves it out (Math.random); tests pass a fixed one. */
  random?: RandomSource;
};

const MAX_HELD_REMINDERS = 60;

function buildChargingAttempt(examId: string, itemCount: number, extras: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id: createId(),
    examId,
    attemptNumber: 1,
    chargeId: createId(),
    chargeAttemptedAt: null,
    unitsCharged: calculateExamCostUnits(itemCount),
    scheduledAt: null,
    remindMinutesBefore: null,
    notificationId: null,
    startedAt: null,
    finishedAt: null,
    score: null,
    totalPoints: null,
    status: 'charging',
    sourceAttemptId: null,
    onlyMissed: false,
    currentPosition: 0,
    elapsedSeconds: 0,
    ...extras,
  };
}

/** Steps 1 of the flow: saves the exam and its first attempt as `charging`, with the key the server will see. */
export async function savePendingExam(plan: NewExamPlan, now: number = serverNow()): Promise<PendingCharge> {
  logAction('Exam › Make', { charge: true, questions: plan.itemCount });
  const exam: Exam = {
    id: createId(),
    topicId: plan.topicId,
    name: plan.examName.trim(),
    itemCount: plan.itemCount,
    shuffleQuestions: plan.shuffleQuestions,
    shuffleChoices: plan.shuffleChoices,
    createdAt: now,
  };
  const attempt = buildChargingAttempt(exam.id, plan.itemCount, {
    scheduledAt: plan.schedule?.scheduledAt ?? null,
    remindMinutesBefore: plan.schedule?.remindMinutesBefore ?? null,
  });
  await queueWrite((database) => insertChargingExam(database, exam, attempt));
  // The exam is saved whatever the charge does next (it may wait offline): the lists, Home and the topic's exam count follow now.
  announceExamsChanged();
  return { attemptId: attempt.id, chargeId: attempt.chargeId, examName: exam.name, itemCount: plan.itemCount };
}

/**
 * The same for a retake: a new attempt of an existing exam, with its own key.
 * Null when the source attempt is gone or has nothing to retake.
 *
 * A waiting missed retake is reused. A waiting shuffled or flagged retake is
 * reused only by the same mode: a student who taps the other one gets
 * `other_retake_waiting` and nothing is saved or charged, because the two look
 * alike in the database and the scope is read back from the charge
 * (see `resolveRetakeScope`).
 */
export async function savePendingRetake(plan: RetakePlan): Promise<SavedRetake> {
  logAction(`Exam › Retake ${plan.mode}`, { charge: true });
  const database = await openDatabase();
  const source = await getAttemptWithExam(database, plan.sourceAttemptId);
  if (!source) return null;
  const questions = await listAttemptQuestions(database, plan.sourceAttemptId);
  const picked = await pickRetakeScope(database, plan.sourceAttemptId, plan.mode, questions);

  if (picked.scope === 'missed') {
    const waitingMissed = await findChargingRetake(database, source.exam.id, plan.sourceAttemptId, true);
    if (waitingMissed) return toPendingCharge(waitingMissed, source.exam.name);
  } else {
    const waiting = await findChargingRetake(database, source.exam.id, plan.sourceAttemptId, false);
    if (waiting) return resolveRetakeScope(waiting, questions.length) === picked.scope ? toPendingCharge(waiting, source.exam.name) : { kind: 'other_retake_waiting' };
  }
  if (picked.itemCount === 0) return null;

  const attempt = buildChargingAttempt(source.exam.id, picked.itemCount, { sourceAttemptId: plan.sourceAttemptId, onlyMissed: picked.scope === 'missed' });
  const saved = await queueWrite((writer) => insertChargingAttempt(writer, attempt));
  announceExamsChanged();
  return { attemptId: saved.id, chargeId: saved.chargeId, examName: source.exam.name, itemCount: picked.itemCount };
}

function toPendingCharge(waiting: ExamAttempt, examName: string): PendingCharge {
  return { attemptId: waiting.id, chargeId: waiting.chargeId, examName, itemCount: waiting.unitsCharged / UNITS_PER_EXAM_ITEM };
}

/**
 * The scope a requested mode really has, and how many items it holds. Flagging
 * every question is the same set as the shuffled retake, so it is saved as
 * that: a flagged scope of every question would read back as 'all' anyway.
 */
async function pickRetakeScope(
  database: SQLiteDatabase,
  sourceAttemptId: string,
  mode: RetakeMode,
  questions: readonly AttemptQuestion[],
): Promise<{ scope: Exclude<RetakeScope, 'topic'>; itemCount: number }> {
  if (mode === 'shuffled') return { scope: 'all', itemCount: questions.length };
  const answers = await listAttemptAnswers(database, sourceAttemptId);
  if (mode === 'missed') return { scope: 'missed', itemCount: findMissedQuestions(questions, answers).length };
  const flaggedCount = findFlaggedQuestions(questions, answers).length;
  return flaggedCount === questions.length ? { scope: 'all', itemCount: questions.length } : { scope: 'flagged', itemCount: flaggedCount };
}

/** Where a charged attempt's questions come from, as drafts, and the scope they were picked by. Empty when there is nothing left to pick from. */
async function collectDrafts(attempt: ExamAttempt, exam: Exam, random: RandomSource): Promise<{ drafts: QuestionDraft[]; scope: RetakeScope }> {
  const database = await openDatabase();
  if (attempt.sourceAttemptId) {
    const questions = await listAttemptQuestions(database, attempt.sourceAttemptId);
    const scope = resolveRetakeScope(attempt, questions.length);
    if (scope === 'all') return { drafts: questions.map(draftFromAttemptQuestion), scope };
    const answers = await listAttemptAnswers(database, attempt.sourceAttemptId);
    const chosen = scope === 'missed' ? findMissedQuestions(questions, answers) : findFlaggedQuestions(questions, answers);
    return { drafts: chosen.map(draftFromAttemptQuestion), scope };
  }
  if (!exam.topicId) return { drafts: [], scope: 'topic' };
  const pickedIds = pickQuestionIds(await listQuestionIdsByTopic(database, exam.topicId), attempt.unitsCharged / UNITS_PER_EXAM_ITEM, random);
  return { drafts: (await listQuestionsByIds(database, pickedIds)).map(draftFromTopicQuestion), scope: 'topic' };
}

/**
 * Step 3 of the flow: picks the questions, copies them into the attempt and
 * marks it ready or scheduled, in one transaction. Then sets the reminder.
 */
export async function buildChargedAttempt(attemptId: string, random: RandomSource = Math.random): Promise<'built' | 'already_built' | 'source_missing'> {
  const found = await getAttemptWithExam(await openDatabase(), attemptId);
  if (!found || found.attempt.status !== 'charging') return 'already_built';
  const { attempt, exam } = found;

  const { drafts, scope } = await collectDrafts(attempt, exam, random);
  if (drafts.length === 0) return 'source_missing';

  // A shuffled retake always reshuffles; the missed-only and flagged retakes and a first attempt follow the exam's own switches.
  const isShuffledRetake = scope === 'all';
  const questions: AttemptQuestion[] = arrangeAttemptQuestions(
    attempt.id,
    drafts,
    { shuffleQuestions: isShuffledRetake || exam.shuffleQuestions, shuffleChoices: isShuffledRetake || exam.shuffleChoices },
    random,
    createId,
  );
  const isScheduled = attempt.scheduledAt !== null;
  const isCompleted = await queueWrite((database) => completeChargedAttempt(database, attempt.id, questions, isScheduled ? 'scheduled' : 'ready'));
  if (isCompleted && isScheduled) await setReminderFor(attempt, exam.name, questions.length);
  return isCompleted ? 'built' : 'already_built';
}

async function setReminderFor(attempt: ExamAttempt, examName: string, itemCount: number): Promise<void> {
  if (attempt.scheduledAt === null || attempt.remindMinutesBefore === null) return;
  const now = serverNow();
  const reminder = { attemptId: attempt.id, examName, itemCount, scheduledAt: attempt.scheduledAt, remindMinutesBefore: attempt.remindMinutesBefore };
  const notificationId = await scheduleExamReminder(reminder, now);
  if (!notificationId) return;
  // The attempt's notification id and the log's row are saved together.
  await queueWrite(async (database) => {
    await saveAttemptNotificationId(database, attempt.id, notificationId);
    await recordExamNotice(database, planExamNotice(reminder, notificationId, now), null, now);
  });
  announceNoticesChanged();
}

/** What the attempt is right now: gone, already built, or still charging with its saved count and whether a request was ever tried. */
async function checkAttemptBeforeSend(pending: PendingCharge): Promise<AttemptCheck> {
  const found = await getAttemptWithExam(await openDatabase(), pending.attemptId);
  if (!found) return { kind: 'gone' };
  if (found.attempt.status !== 'charging') return { kind: 'settled' };
  return { kind: 'charging', itemCount: found.attempt.unitsCharged / UNITS_PER_EXAM_ITEM, isSent: found.attempt.chargeAttemptedAt !== null };
}

/**
 * What to charge for, decided just before the first request of an attempt.
 *
 * The topic is counted again (the exam may have waited offline while questions were added or deleted), and a
 * deleted or emptied topic is dropped with nothing charged. Then:
 * - an exam from the person's own topic takes every question the topic has, so the saved count and the exam's
 *   item count follow the topic up or down;
 * - an exam from a template topic has a count the person picked (15 to 50): it follows the topic down when
 *   questions were deleted, and never up, so `min(saved, now)`.
 * A retake keeps its own question set and its saved count. Only called for an attempt never sent; once a request
 * has gone out, the saved count is sent unchanged.
 */
async function prepareChargeCount(pending: PendingCharge): Promise<PreparedCharge> {
  const database = await openDatabase();
  const found = await getAttemptWithExam(database, pending.attemptId);
  // The server probe before this can take seconds: the attempt may be gone or settled by now.
  if (!found) return { kind: 'gone' };
  if (found.attempt.status !== 'charging') return { kind: 'settled' };
  const { attempt, exam } = found;
  const saved = attempt.unitsCharged / UNITS_PER_EXAM_ITEM;
  if (attempt.chargeAttemptedAt !== null || attempt.sourceAttemptId !== null) return { kind: 'send', itemCount: saved };

  if (exam.topicId === null) return { kind: 'topic_gone' };
  const available = findMaxExamItems(await countQuestionsByTopic(database, exam.topicId));
  if (available === 0) return { kind: 'topic_empty' };
  const isTemplateTopic = (await findTopicTemplateId(database, exam.topicId)) !== null;
  const current = isTemplateTopic ? Math.min(saved, available) : available;
  if (current === saved) return { kind: 'send', itemCount: saved };
  const isRepriced = await queueWrite((writer) => repriceUnsentExam(writer, attempt.id, exam.id, current, calculateExamCostUnits(current)));
  // Lost the race to a send that just went out: the saved count stands.
  return { kind: 'send', itemCount: isRepriced ? current : saved };
}

/** One run per attempt at a time: the screen's own run and the app-open retry must not both charge. */
const runsInFlight = new Map<string, Promise<ChargeOutcome>>();

/**
 * Steps 2 to 5: asks the server to charge under the attempt's own key and acts
 * on the answer. Safe to call again for an attempt left `charging`: the same
 * key goes out, and the server never charges twice.
 */
export function runCharge(pending: PendingCharge, options: ChargeRunOptions): Promise<ChargeOutcome> {
  const running = runsInFlight.get(pending.attemptId);
  if (running) return running;

  const ports: ChargePorts = {
    checkAttempt: checkAttemptBeforeSend,
    canReachServer: () => canReachServer(options.signal),
    prepareCharge: prepareChargeCount,
    markAttempted: (attemptId) => queueWrite((database) => markChargeAttempted(database, attemptId, serverNow())),
    requestCharge: async (charge) => {
      const charged = await chargeExam({ ...charge, signal: options.signal });
      return { balanceUnits: charged.balanceUnits, sendableUnits: charged.sendableUnits };
    },
    applyBalance: options.onBalance,
    buildAttempt: (attemptId) => buildChargedAttempt(attemptId, options.random),
    markUnconfirmed: (attemptId) => queueWrite((database) => markChargeUnconfirmed(database, attemptId)),
    discardAttempt: async (attemptId) => {
      await queueWrite((database) => discardChargingAttempt(database, attemptId));
    },
  };
  const run = settleCharge(pending, ports)
    .then(async (outcome) => {
      if (outcome.kind === 'ready' || outcome.kind === 'source_missing') {
        announceExamsChanged();
        void checkLowPoints(outcome.balanceUnits).catch((error: unknown) => console.warn('[reviewer] low points check failed', error));
      } else if (!isChargeStillPending(outcome)) {
        announceExamsChanged();
      }
      return outcome;
    })
    .finally(() => runsInFlight.delete(pending.attemptId));
  runsInFlight.set(pending.attemptId, run);
  return run;
}

/** Reads a saved `charging` attempt back into what `runCharge` needs. Null if it is no longer charging. */
export async function loadPendingCharge(attemptId: string): Promise<PendingCharge | null> {
  const found = await getAttemptWithExam(await openDatabase(), attemptId);
  if (!found || found.attempt.status !== 'charging') return null;
  return { attemptId, chargeId: found.attempt.chargeId, examName: found.exam.name, itemCount: found.attempt.unitsCharged / UNITS_PER_EXAM_ITEM };
}

/**
 * Settles every attempt left `charging` (the phone was offline, or the app was
 * closed mid-charge). Stops at the first one the server cannot be reached for.
 */
export async function retryPendingCharges(options: ChargeRunOptions): Promise<ChargeOutcome[]> {
  const outcomes: ChargeOutcome[] = [];
  for (const attemptId of await listChargingAttemptIds(await openDatabase())) {
    if (options.signal?.aborted) break;
    const pending = await loadPendingCharge(attemptId);
    if (!pending) continue;
    const outcome = await runCharge(pending, options);
    outcomes.push(outcome);
    // Nobody is looking at this one: say what became of it, so a dropped exam is never silent.
    const note = describeNotMade(pending.examName, outcome);
    if (note) noteNotMade(pending.attemptId, note);
    if (isChargeStillPending(outcome)) break;
  }
  return outcomes;
}

/**
 * Makes sure the phone holds a reminder for each scheduled exam that wants one:
 * after a restart, a reinstall of notifications, or a reminder that could not be
 * set when the exam was made. Only the soonest few are held (iOS keeps 64).
 */
export async function reconcileExamReminders(now: number = serverNow()): Promise<void> {
  // Ones set while the phone's clock read differently ring at the wrong real time: they go, and are set again below.
  await cancelStaleExamReminders();
  const remindable = await listRemindableAttempts(await openDatabase(), MAX_HELD_REMINDERS);
  const held = await listHeldReminderIds();
  // Reminders the phone already holds are logged too (a no-op when their row is there): ones set before the
  // Notifications list existed have none.
  const heldNotices: NewNotice[] = [];
  for (const item of remindable) {
    if (item.notificationId && held.has(item.notificationId)) {
      const heldNotice = planExamNotice(item, item.notificationId, now);
      if (heldNotice) heldNotices.push(heldNotice);
      continue;
    }
    if (computeReminderAt(item.scheduledAt, item.remindMinutesBefore, now) === null) continue;
    const notificationId = await scheduleExamReminder(
      { attemptId: item.attemptId, examName: item.examName, itemCount: item.itemCount, scheduledAt: item.scheduledAt, remindMinutesBefore: item.remindMinutesBefore },
      now,
    );
    if (!notificationId) continue;
    // The row of the notification this one replaces goes, so a restore or a lost reminder never lists twice.
    await queueWrite(async (database) => {
      await saveAttemptNotificationId(database, item.attemptId, notificationId);
      await recordExamNotice(database, planExamNotice(item, notificationId, now), item.notificationId, now);
    });
    announceNoticesChanged();
  }
  if (heldNotices.length > 0) await writeNotices(heldNotices);
}

/**
 * Removes an attempt whose charge was never confirmed, on the student's word (it holds no questions). The exam goes
 * with it when it was the exam's only attempt. False when the attempt is gone or not unconfirmed.
 */
export async function removeUnconfirmedAttempt(attemptId: string): Promise<boolean> {
  logAction('Exam › Remove unconfirmed charge');
  const isRemoved = await queueWrite((database) => discardUnconfirmedAttempt(database, attemptId));
  announceExamsChanged();
  return isRemoved;
}

/**
 * Deletes the exam with its attempts and scores and cancels its reminders. The
 * topic stays and nothing is refunded.
 */
export async function removeExam(examId: string): Promise<boolean> {
  logAction('Exam › Delete');
  const notificationIds = await listAttemptNotificationIds(await openDatabase(), examId);
  await cancelExamReminders(notificationIds);
  const isRemoved = await queueWrite(async (database) => {
    // Reminders still to come leave the list; those that rang stay as history.
    await forgetExamNotices(database, notificationIds, serverNow());
    return deleteExam(database, examId);
  });
  announceNoticesChanged();
  // The Exams tab drops the row with no read; the exam's own detail screen is left alone (a read would find nothing).
  // Every other screen showing this exam is marked stale.
  updateQueryData(examsQueryKeys.list, removeExamFromList(examId));
  announceExamsChanged([examsQueryKeys.list, examsQueryKeys.detail(examId)]);
  return isRemoved;
}

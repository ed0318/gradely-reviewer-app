import { ApiError } from '@/api/errors';
import { fetchMe } from '@/api/auth';
import { requestEducationLevel, type EducationLevel, type EducationLevelChange } from '@/api/educationLevel';
import { queueWrite } from '@/db/client';
import { eraseStudyDataForLevelReset } from '@/db/repositories/localData';
import { readPreferences } from '@/features/preferences/preferenceFiles';
import { markLevelResetErased, saveLevelResetPending } from '@/features/preferences/preferenceActions';
import { deleteStudyProgressFiles } from '@/features/study/studyFiles';
import { cancelHeldExamReminders } from '@/notifications/examReminders';
import { invalidateQueries } from '@/lib/query/queryInvalidation';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { serverNow } from '@/lib/serverClock';

/**
 * The paid level change on this phone (D-C3, legal 18 Dec). The server charges and answers; only a `changed`
 * answer erases the study data here, and the erase must finish even if the app is closed halfway:
 *
 *   mark saved (account, level, text, key) -> server charges -> erase -> erased noted -> mark cleared
 *
 * The server writes the charge and the new level in one transaction, so its level tells what happened. The mark is on
 * disk before the charge is asked for, and the next open settles it from `GET /me` (`finishPendingLevelReset`) without
 * ever sending the change again. What the erase keeps: the profile, the notices already rung, the settings, the backup
 * links and the study settings file. What it does not touch: the daily study reminder.
 */

/** What an erase leaves stale on screen: everything made from the study data. Notices lose the exam reminders still to come. */
const ROOTS_AFTER_ERASE = [QUERY_ROOTS.topics, QUERY_ROOTS.questions, QUERY_ROOTS.exams, QUERY_ROOTS.progress, QUERY_ROOTS.study, QUERY_ROOTS.notices] as const;

/** Clearing the mark matters: left on, the next open would ask the server again, and could erase a second time. So it is tried twice. */
const CLEAR_ATTEMPTS = 2;

/** The erase itself, in the order that never leaves a reminder for an exam that is gone: reminders, rows, files. */
export async function runLevelResetErase(): Promise<void> {
  await cancelHeldExamReminders();
  await queueWrite((database) => eraseStudyDataForLevelReset(database, serverNow()));
  await deleteStudyProgressFiles();
  invalidateQueries(...ROOTS_AFTER_ERASE);
}

async function clearLevelResetMark(): Promise<void> {
  for (let attempt = 1; attempt <= CLEAR_ATTEMPTS; attempt += 1) {
    try {
      await saveLevelResetPending(null);
      return;
    } catch (error) {
      console.warn(`[reviewer] level reset mark not cleared (try ${attempt})`, error);
    }
  }
}

export type LevelChangeRequest = {
  /** The signed-in account: the mark belongs to it. */
  accountId: string;
  level: EducationLevel;
  otherText: string | null;
  /** The level this phone holds now (null: none yet). The server refuses with `level_changed_elsewhere` when its own differs. */
  expectedLevel: EducationLevel | null;
  /** Made once per confirmed change, kept for its retries, so a second send never charges twice. */
  idempotencyKey: string;
  /** Another level (a paid change). False for the first pick and for editing the Other text, which charge and erase nothing. */
  isPaidChange: boolean;
  signal?: AbortSignal;
};

/** The statuses that say the server looked at the request and changed nothing. Anything else may have been charged. */
const REFUSAL_STATUSES: readonly number[] = [400, 401, 402, 403, 409, 422, 429];

/** True when the server answered with a refusal that proves nothing was charged. No answer, a 5xx or an unreadable answer is not one. */
export function isDefiniteRefusal(error: unknown): boolean {
  return error instanceof ApiError && REFUSAL_STATUSES.includes(error.status);
}

/** The erase is done: note it, then clear the mark. A failed note is only logged, since clearing is what ends the work. */
async function finishErasedChange(): Promise<void> {
  try {
    await markLevelResetErased(serverNow());
  } catch (error) {
    console.warn('[reviewer] level reset erase not noted', error);
  }
  await clearLevelResetMark();
}

/**
 * Sends the level and, when the server answers `changed`, erases the study data. A paid change is written to disk
 * FIRST (account, level, text and key), so an app closed at any point afterwards can settle it at the next open from the
 * server's level. If the mark cannot be written the request is never sent. Only a definite refusal (the server looked and
 * changed nothing) clears the mark; no answer, a server error or an unreadable answer keeps it, since the charge may
 * have happened.
 */
export async function changeEducationLevel(request: LevelChangeRequest): Promise<EducationLevelChange> {
  const { accountId, level, otherText, idempotencyKey, expectedLevel } = request;
  if (request.isPaidChange) await saveLevelResetPending({ accountId, level, otherText, idempotencyKey });
  let change: EducationLevelChange;
  try {
    change = await requestEducationLevel({ level, otherText, expectedLevel, idempotencyKey, signal: request.signal });
  } catch (error) {
    if (request.isPaidChange && isDefiniteRefusal(error)) await clearLevelResetMark();
    throw error;
  }
  if (change.outcome === 'changed') await runLevelResetErase();
  if (request.isPaidChange) await finishErasedChange();
  return change;
}

/** What the phone needs after a finished change: the level now on the server and the balance after the charge. */
export type LevelResetResult = Pick<EducationLevelChange, 'level' | 'otherText' | 'balanceUnits' | 'sendableUnits'>;

/**
 * Called at launch once signed in, for a paid change the last session did not finish. It never sends the change again:
 *  - the mark belongs to another account: cleared, nothing sent, nothing erased;
 *  - the erase was already noted as done: only cleared;
 *  - otherwise `GET /me`. The server writes the charge and the level together, so its level (and Other text) equal to the
 *    pending ones means the charge happened: the erase runs once and the mark clears. Any other level means nothing was
 *    charged: the mark clears and nothing is erased.
 * No answer from `/me` leaves the mark for the next open. Returns the level and balance to show when the charge happened,
 * so the caller can update both.
 */
export async function finishPendingLevelReset(signedInAccountId: string): Promise<LevelResetResult | null> {
  const { pendingLevelReset: pending } = await readPreferences();
  if (!pending) return null;
  if (pending.accountId !== signedInAccountId || pending.erasedAt !== undefined) {
    await clearLevelResetMark();
    return null;
  }
  let me: Awaited<ReturnType<typeof fetchMe>>;
  try {
    me = await fetchMe();
  } catch {
    return null;
  }
  const isCharged = me.educationLevel === pending.level && (me.educationLevelOther ?? null) === pending.otherText;
  if (!isCharged) {
    await clearLevelResetMark();
    return null;
  }
  await runLevelResetErase();
  await finishErasedChange();
  return { level: pending.level, otherText: me.educationLevelOther ?? null, balanceUnits: me.balanceUnits, sendableUnits: me.sendableUnits };
}

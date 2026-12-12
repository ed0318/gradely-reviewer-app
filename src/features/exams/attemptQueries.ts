import { openDatabase } from '@/db/client';
import type { AttemptQuestion, Exam, ExamAttempt } from '@/db/records';
import { findBestOtherFinishedAttempt, findPreviousFinishedAttempt } from '@/db/repositories/attempts';
import { countExamAttempts, getAttemptWithExam } from '@/db/repositories/exams';
import { beginAttempt, readAttemptContent, type GivenAnswer } from './attemptActions';
import type { ResultsData } from './cache';

/** The reads behind Take and Results: SQLite only, nothing from `src/api`. Each reads once, when its screen opens. */

/** A read whose screen has gone stops before its next write; its answer is dropped by the query anyway. */
function stopIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('The screen is gone, so this read was dropped.');
}

export type AttemptRead =
  | { status: 'missing' }
  /** Taken already: Take sends the student to Results. */
  | { status: 'finished' }
  /** Still being charged for: it cannot be taken yet. */
  | { status: 'waiting' }
  | { status: 'ready'; attempt: ExamAttempt; exam: Exam; questions: AttemptQuestion[]; given: Record<string, GivenAnswer> };

/** Opens an attempt to take: starts it if it has not been (that write is the one thing this read does), then reads its questions and the answers given. */
export async function readAttemptToTake(attemptId: string, signal: AbortSignal): Promise<AttemptRead> {
  const found = await getAttemptWithExam(await openDatabase(), attemptId);
  stopIfAborted(signal);
  if (!found) return { status: 'missing' };
  if (found.attempt.status === 'finished') return { status: 'finished' };
  if (found.attempt.status === 'charging') return { status: 'waiting' };
  if (found.attempt.status !== 'in_progress') await beginAttempt(attemptId);
  const { questions, answers } = await readAttemptContent(attemptId);
  const given: Record<string, GivenAnswer> = {};
  for (const answer of answers) given[answer.attemptQuestionId] = { given: answer.givenAnswer, isFlagged: answer.isFlagged };
  return { status: 'ready', attempt: found.attempt, exam: found.exam, questions, given };
}

/** Everything Results shows for one attempt. */
export async function readResults(attemptId: string): Promise<ResultsData> {
  const database = await openDatabase();
  const found = await getAttemptWithExam(database, attemptId);
  if (!found) return { kind: 'missing' };
  if (found.attempt.status !== 'finished') return { kind: 'notFinished' };
  const { questions, answers } = await readAttemptContent(attemptId);
  const previous = await findPreviousFinishedAttempt(database, found.exam.id, found.attempt.attemptNumber);
  const best = await findBestOtherFinishedAttempt(database, found.exam.id, attemptId);
  const attemptCount = await countExamAttempts(database, found.exam.id);
  return { kind: 'ready', ...found, questions, answers, previous, best, attemptCount };
}

import type { Exam, ExamAttempt } from '@/db/records';
import { UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';

/** What the exam detail shows and does, worked out from the exam's attempts. Pure, so it is tested. */

/** How many items an attempt holds: a missed-only retake holds fewer than the exam. */
export const countAttemptItems = (attempt: Pick<ExamAttempt, 'unitsCharged'>): number => attempt.unitsCharged / UNITS_PER_EXAM_ITEM;

/** Still waiting to be charged, or charged but never confirmed: neither holds questions, and neither was made. */
const hasQuestions = (attempt: ExamAttempt): boolean => attempt.status !== 'charging' && attempt.status !== 'unconfirmed';

/** The attempt with the highest number: its state is the exam's state (D1). Null for an exam with no attempt. */
export function findLatestAttempt(attempts: readonly ExamAttempt[]): ExamAttempt | null {
  return attempts.reduce<ExamAttempt | null>((latest, attempt) => (latest === null || attempt.attemptNumber > latest.attemptNumber ? attempt : latest), null);
}

/**
 * Where a whole-exam Retake copies its questions from: attempt 1, the full question set, never the latest attempt
 * (which may be a missed-only retake of 5 items). If attempt 1 is gone or not yet charged, the lowest-numbered one that has questions.
 */
export function findRetakeSource(attempts: readonly ExamAttempt[]): ExamAttempt | null {
  const built = attempts.filter(hasQuestions);
  return built.reduce<ExamAttempt | null>((first, attempt) => (first === null || attempt.attemptNumber < first.attemptNumber ? attempt : first), null);
}

export type HistoryRow = { attemptId: string; attemptNumber: number; finishedAt: number; score: number; totalPoints: number; elapsedSeconds: number };

/** The finished attempts, newest first (by when they finished, then by number), each with the id that opens its results. */
export function buildHistoryRows(attempts: readonly ExamAttempt[]): HistoryRow[] {
  return attempts
    .filter((attempt) => attempt.status === 'finished')
    .map((attempt) => ({
      attemptId: attempt.id,
      attemptNumber: attempt.attemptNumber,
      finishedAt: attempt.finishedAt ?? 0,
      score: attempt.score ?? 0,
      totalPoints: attempt.totalPoints ?? 0,
      elapsedSeconds: attempt.elapsedSeconds,
    }))
    .sort((a, b) => b.finishedAt - a.finishedAt || b.attemptNumber - a.attemptNumber);
}

/** How many attempts deleting the exam removes: one still waiting for internet, or never confirmed, was never made, so it is not counted. */
export const countDeletableAttempts = (attempts: readonly ExamAttempt[]): number => attempts.filter(hasQuestions).length;

/** The one primary action at the foot of the screen. `none` draws no footer. */
export type FooterAction =
  | { kind: 'continue'; attemptId: string; questionNumber: number; itemCount: number }
  | { kind: 'start'; attemptId: string; itemCount: number }
  | { kind: 'startNow'; attemptId: string }
  | { kind: 'retake'; sourceAttemptId: string; itemCount: number; costUnits: number }
  | { kind: 'none' };

export function decideFooter(attempts: readonly ExamAttempt[]): FooterAction {
  const latest = findLatestAttempt(attempts);
  if (latest === null) return { kind: 'none' };
  switch (latest.status) {
    case 'unconfirmed':
      // Nothing to continue or start in it: the footer goes by what came before, and the student can make it again.
      return decideFooter(attempts.filter((attempt) => attempt.id !== latest.id));
    case 'in_progress':
      return { kind: 'continue', attemptId: latest.id, questionNumber: latest.currentPosition + 1, itemCount: countAttemptItems(latest) };
    case 'ready':
      return { kind: 'start', attemptId: latest.id, itemCount: countAttemptItems(latest) };
    case 'scheduled':
      return { kind: 'startNow', attemptId: latest.id };
    case 'finished': {
      const source = findRetakeSource(attempts);
      return source ? { kind: 'retake', sourceAttemptId: source.id, itemCount: countAttemptItems(source), costUnits: source.unitsCharged } : { kind: 'none' };
    }
    case 'charging':
      return { kind: 'none' };
  }
}

/** The card at the top: why the footer says what it says. */
export type StatusCard =
  | { kind: 'finished'; attemptId: string; attemptNumber: number; score: number; totalPoints: number; finishedAt: number }
  | { kind: 'inProgress'; questionNumber: number; itemCount: number; attemptNumber: number }
  | { kind: 'ready'; itemCount: number }
  | { kind: 'scheduled'; scheduledAt: number | null }
  | { kind: 'charging' };

/** An attempt whose charge was never confirmed. `removesExam`: it is the exam's only attempt, so removing it takes the exam with it. */
export type UnconfirmedAttempt = { attemptId: string; removesExam: boolean };

/** Every unconfirmed attempt of the exam, oldest first: each gets its own note, whether or not it is the latest. */
export function listUnconfirmedAttempts(attempts: readonly ExamAttempt[]): UnconfirmedAttempt[] {
  return attempts
    .filter((attempt) => attempt.status === 'unconfirmed')
    .sort((a, b) => a.attemptNumber - b.attemptNumber)
    .map((attempt) => ({ attemptId: attempt.id, removesExam: attempts.length === 1 }));
}

/**
 * `examItemCount` stands in for an exam with no attempt at all, which reads as ready. Null when every attempt is
 * unconfirmed: their own notes say it, and there is no state to describe.
 */
export function decideStatusCard(attempts: readonly ExamAttempt[], examItemCount: number): StatusCard | null {
  const latest = findLatestAttempt(attempts);
  if (latest === null) return { kind: 'ready', itemCount: examItemCount };
  switch (latest.status) {
    case 'finished':
      return { kind: 'finished', attemptId: latest.id, attemptNumber: latest.attemptNumber, score: latest.score ?? 0, totalPoints: latest.totalPoints ?? 0, finishedAt: latest.finishedAt ?? 0 };
    case 'in_progress':
      return { kind: 'inProgress', questionNumber: latest.currentPosition + 1, itemCount: countAttemptItems(latest), attemptNumber: latest.attemptNumber };
    case 'ready':
      return { kind: 'ready', itemCount: countAttemptItems(latest) };
    case 'scheduled':
      return { kind: 'scheduled', scheduledAt: latest.scheduledAt };
    case 'charging':
      return { kind: 'charging' };
    case 'unconfirmed':
      // Told by its own note, not by this card: the card goes by the attempt before it.
      return attempts.length === 1 ? null : decideStatusCard(attempts.filter((attempt) => attempt.id !== latest.id), examItemCount);
  }
}

export type ExamDetailView = {
  card: StatusCard | null;
  footer: FooterAction;
  history: HistoryRow[];
  unconfirmed: UnconfirmedAttempt[];
  deleteAttemptCount: number;
};

export function buildExamDetailView(exam: Pick<Exam, 'itemCount'>, attempts: readonly ExamAttempt[]): ExamDetailView {
  return {
    card: decideStatusCard(attempts, exam.itemCount),
    footer: decideFooter(attempts),
    history: buildHistoryRows(attempts),
    unconfirmed: listUnconfirmedAttempts(attempts),
    deleteAttemptCount: countDeletableAttempts(attempts),
  };
}

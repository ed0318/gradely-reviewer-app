import { formatPointsWithUnit } from '@/lib/pointUnits';
import { PENDING_CHARGE_DETAIL } from '@/features/exams/pendingChargeText';
import { formatDateMade } from '@/features/exams/examListText';
import { calculatePercent, formatScheduledAt, formatScorePoints } from '@/features/exams/formatExam';
import { formatAttemptScore, formatAttemptTime } from '@/features/progress/progressFormat';
import type { FooterAction, HistoryRow, StatusCard } from './examDetailView';
import type { ExamFlashcardEntry } from './examFlashcardEntry';

/** The words of the exam detail, from docs/specs/reviewer-exams-navigation.md (Strings). Pure, so they are tested. */

export const EXAM_DETAIL = {
  back: 'Back',
  eyebrow: 'EXAM',
  menuLabel: 'Exam options',
  deleteLabel: 'Delete exam',
  deleteHint: 'Removes this exam and all its attempts.',
  topicGone: 'Topic deleted',
  scores: 'SCORES',
  attempts: 'ATTEMPTS',
  loading: 'Loading this exam',
  errorTitle: 'Could not open this exam',
  errorBody: 'Something went wrong reading it from this phone.',
  retry: 'Try again',
  scoresErrorTitle: "Couldn't read this exam's scores",
  scoresErrorBody: 'Something went wrong reading them from this phone.',
  goneTitle: 'Exam not found',
  goneBody: 'It may have been deleted.',
  noScoresTitle: 'No scores yet',
  noScoresBody: 'Finish this exam and its scores show up here.',
  deleteDone: 'Exam deleted',
  deleteFailed: 'Could not delete this exam. Nothing was deleted. Try again.',
  opensResults: 'Opens the results',
  removeUnconfirmed: 'Remove',
  removeUnconfirmedTitle: 'Remove this attempt?',
  removeUnconfirmedFailed: 'Could not remove it. Nothing was removed. Try again.',
} as const;

const describeItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

/** "30 items · Made Dec 8, 2026". */
export const describeExamFacts = (itemCount: number, createdAt: number): string => `${describeItems(itemCount)} · Made ${formatDateMade(createdAt)}`;

export type StatusCardText = { eyebrow: string; main: string; sub: string | null; accessibilityLabel?: string };

/** What each variant of the card says. The finished card is a button; the others only tell. */
export function describeStatusCard(card: StatusCard): StatusCardText {
  switch (card.kind) {
    case 'finished': {
      const score = formatAttemptScore(card.score, card.totalPoints);
      return {
        eyebrow: 'LAST ATTEMPT',
        main: `${score} · ${calculatePercent(card.score, card.totalPoints)}%`,
        sub: `Attempt ${card.attemptNumber} · ${formatDateMade(card.finishedAt)}`,
        accessibilityLabel: `Review attempt ${card.attemptNumber}, ${formatScorePoints(card.score)} out of ${formatScorePoints(card.totalPoints)}. Opens the results.`,
      };
    }
    case 'inProgress':
      return { eyebrow: 'IN PROGRESS', main: `Question ${card.questionNumber} of ${card.itemCount}`, sub: `Attempt ${card.attemptNumber}` };
    case 'ready':
      return { eyebrow: 'READY TO START', main: describeItems(card.itemCount), sub: null };
    case 'scheduled':
      return { eyebrow: 'SCHEDULED', main: formatScheduledAt(card.scheduledAt), sub: 'Start now to take it early.' };
    case 'charging':
      return { eyebrow: 'WAITING FOR INTERNET', main: 'This exam is saved on this phone.', sub: PENDING_CHARGE_DETAIL };
  }
}

/** The note for an attempt whose charge was never confirmed. */
export const UNCONFIRMED_NOTE = { eyebrow: 'NOT CONFIRMED', main: 'Charge not confirmed.', sub: 'Check your points history before you make it again.' } as const;

export const WAITING_SUB_OFFLINE = 'Still no answer from the server. Try again later.';
export const describeWaitingRetry = (isRetrying: boolean): string => (isRetrying ? 'Trying…' : 'Try again');

export type FooterText = { label: string; accessibilityLabel: string; price: string | null };

/** The footer button's label, its spoken label and (for Retake) the price pill. Null for no footer. */
export function describeFooter(footer: FooterAction): FooterText | null {
  switch (footer.kind) {
    case 'continue':
      return { label: 'Continue', accessibilityLabel: `Continue at question ${footer.questionNumber} of ${footer.itemCount}`, price: null };
    case 'start':
      return { label: 'Start', accessibilityLabel: `Start, ${describeItems(footer.itemCount)}`, price: null };
    case 'startNow':
      return { label: 'Start now', accessibilityLabel: 'Start now. Takes the exam before its scheduled time.', price: null };
    case 'retake': {
      const price = formatPointsWithUnit(footer.costUnits);
      return { label: 'Retake', accessibilityLabel: `Retake, ${price}. All ${footer.itemCount} items again, in a new order.`, price };
    }
    case 'none':
      return null;
  }
}

/** The flashcards button under Start / Start now (docs/specs/reviewer-exam-flashcards-copy.md). It is the topic's whole deck, so the words say so. */
export function describeFlashcardEntry(entry: ExamFlashcardEntry): { label: string; accessibilityLabel: string } {
  const cards = `${entry.cardCount} ${entry.cardCount === 1 ? 'card' : 'cards'}`;
  return { label: "Study the topic's flashcards", accessibilityLabel: `Study the topic's flashcards, ${cards}. Does not start the exam.` };
}

/** One row of the attempts table, as a screen reader says it. */
export function describeAttemptRow(row: HistoryRow): { date: string; score: string; time: string; accessibilityLabel: string } {
  const date = formatDateMade(row.finishedAt);
  const score = formatAttemptScore(row.score, row.totalPoints);
  const time = formatAttemptTime(row.elapsedSeconds);
  return { date, score, time, accessibilityLabel: `Attempt ${row.attemptNumber}, ${date}, score ${score}, time ${time}. ${EXAM_DETAIL.opensResults}.` };
}

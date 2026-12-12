import type { AttemptAnswer, AttemptQuestion, Exam, ExamAttempt } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import type { AttemptScore } from '@/db/repositories/attempts';
import type { FeedData, Updater } from '@/lib/query/queryKeys';
import { scoreAttempt } from './scoreAttempt';

/**
 * Pure updaters for what exam screens hold, so a save shows at once without a read
 * (`updateQueryData`). Each hands back the same value when the save did not touch it.
 */

/** What the Results query holds once the attempt is read. */
export type ResultsReady = {
  kind: 'ready';
  attempt: ExamAttempt;
  exam: Exam;
  questions: AttemptQuestion[];
  answers: AttemptAnswer[];
  previous: AttemptScore | null;
  best: AttemptScore | null;
  attemptCount: number;
};
/** `notFinished`: the attempt is not taken yet, so Results sends the student to Take. */
export type ResultsData = ResultsReady | { kind: 'missing' } | { kind: 'notFinished' };

/**
 * The Exams tab holds the exam rows as they are on the phone (the search and the segment run over them in memory),
 * so dropping a deleted exam's row is right in every view. Rows not loaded yet need no change: the next page
 * starts from the rows held.
 */
export function removeExamFromList(examId: string): Updater<FeedData<ExamListItem>> {
  return (feed) => (feed.rows.some((row) => row.id === examId) ? { ...feed, rows: feed.rows.filter((row) => row.id !== examId) } : feed);
}

/** An essay marked right or wrong: the answer, and the attempt's score with it counted (the screen's score follows the answers). */
export function markEssayInResults(questionId: string, isCorrect: boolean): Updater<ResultsData> {
  return (data) => {
    if (data.kind !== 'ready') return data;
    if (!data.answers.some((answer) => answer.attemptQuestionId === questionId && answer.isCorrect !== isCorrect)) return data;
    const answers = data.answers.map((answer) => (answer.attemptQuestionId === questionId ? { ...answer, isCorrect } : answer));
    const { score, totalPoints } = scoreAttempt(data.questions, answers);
    return { ...data, answers, attempt: { ...data.attempt, score, totalPoints } };
  };
}

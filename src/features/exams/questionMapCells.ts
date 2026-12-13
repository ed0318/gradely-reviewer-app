import type { GivenAnswer } from './attemptActions';

/** One numbered cell of the question map: its place in the exam and what it shows. */
export type QuestionMapCell = {
  /** Zero-based position in the exam; what the jump goes to. */
  index: number;
  /** One-based, as the student reads it. */
  number: number;
  isAnswered: boolean;
  isFlagged: boolean;
  isCurrent: boolean;
};

type MapQuestion = { id: string };

/** Answered means something other than blank was given; the same test the Submit confirm counts blanks by. */
export function isAnswerGiven(answer: GivenAnswer | undefined): boolean {
  return (answer?.given ?? '').trim() !== '';
}

/** The cells of the map, in exam order; `flaggedOnly` keeps just the flagged ones (each keeps its own number). */
export function buildQuestionMapCells(questions: readonly MapQuestion[], given: Record<string, GivenAnswer>, currentIndex: number, flaggedOnly: boolean): QuestionMapCell[] {
  const cells: QuestionMapCell[] = [];
  questions.forEach((question, index) => {
    const answer = given[question.id];
    const isFlagged = answer?.isFlagged ?? false;
    if (flaggedOnly && !isFlagged) return;
    cells.push({ index, number: index + 1, isAnswered: isAnswerGiven(answer), isFlagged, isCurrent: index === currentIndex });
  });
  return cells;
}

/** "Question 7, answered", "Question 7, not answered", "Question 7, flagged", "Question 7, answered and flagged". */
export function describeQuestionCell(cell: Pick<QuestionMapCell, 'number' | 'isAnswered' | 'isFlagged'>): string {
  if (cell.isAnswered && cell.isFlagged) return `Question ${cell.number}, answered and flagged`;
  if (cell.isFlagged) return `Question ${cell.number}, flagged`;
  return `Question ${cell.number}, ${cell.isAnswered ? 'answered' : 'not answered'}`;
}

/** "Question 7 of 30. Open the question list." */
export const describeOpenQuestionMap = (position: number, total: number): string => `Question ${position} of ${total}. Open the question list.`;

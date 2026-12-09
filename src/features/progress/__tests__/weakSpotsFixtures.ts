import type { AttemptAnswer, AttemptQuestion, QuestionType } from '@/db/records';
import type { FinishedAttemptItem } from '@/db/repositories/attempts';
import { buildAttempt } from '@/db/testing/fixtures';
import type { AttemptContent } from '../weakSpots';

/** Test-only builders for Weak spots: an attempt whose items were answered right, wrong or (an essay) not yet marked. */

export type Outcome = 'right' | 'wrong' | 'blank' | 'pending';
export type ItemSpec = { text: string; type?: QuestionType; outcome: Outcome };

let nextId = 0;

function buildItem(attemptId: string, position: number, spec: ItemSpec): { question: AttemptQuestion; answer: AttemptAnswer } {
  const type = spec.type ?? 'identification';
  const id = `${attemptId}-q${position}-${(nextId += 1)}`;
  const base = { id, attemptId, position, type, question: spec.text, point: 1 };
  const question: AttemptQuestion =
    type === 'multiple'
      ? { ...base, answer: null, choices: [{ choiceText: 'Right', isCorrect: true }, { choiceText: 'Wrong', isCorrect: false }] }
      : { ...base, answer: type === 'truefalse' ? 'true' : type === 'essay' ? 'The guide.' : 'Mitochondrion', choices: null };

  const given: Record<ItemSpec['outcome'], Record<QuestionType, string | null>> = {
    right: { multiple: '0', truefalse: 'true', identification: ' mitochondrion ', essay: 'My essay' },
    wrong: { multiple: '1', truefalse: 'false', identification: 'Ribosome', essay: 'My essay' },
    blank: { multiple: null, truefalse: null, identification: null, essay: null },
    pending: { multiple: null, truefalse: null, identification: null, essay: 'My essay' },
  };
  const isMarkedEssay = type === 'essay' && (spec.outcome === 'right' || spec.outcome === 'wrong');
  const answer: AttemptAnswer = {
    id: `${id}-answer`,
    attemptQuestionId: id,
    givenAnswer: given[spec.outcome][type],
    isCorrect: isMarkedEssay ? spec.outcome === 'right' : null,
    isFlagged: false,
  };
  return { question, answer };
}

export type AttemptSpec = {
  id: string;
  examId?: string;
  examName?: string;
  /** Null: the topic is deleted. */
  topicId?: string | null;
  topicTitle?: string | null;
  finishedAt: number;
  attemptNumber?: number;
  score?: number | null;
  totalPoints?: number | null;
  items: ItemSpec[];
};

export function buildContent(spec: AttemptSpec): AttemptContent {
  const built = spec.items.map((item, index) => buildItem(spec.id, index + 1, item));
  const topicId = spec.topicId === undefined ? 'topic-1' : spec.topicId;
  const attempt: FinishedAttemptItem = {
    ...buildAttempt({
      id: spec.id,
      examId: spec.examId ?? 'exam-1',
      attemptNumber: spec.attemptNumber ?? 1,
      status: 'finished',
      finishedAt: spec.finishedAt,
      score: spec.score === undefined ? 5 : spec.score,
      totalPoints: spec.totalPoints === undefined ? 10 : spec.totalPoints,
    }),
    examName: spec.examName ?? 'Quiz 1',
    topicId,
  };
  const topicTitle = spec.topicTitle === undefined ? (topicId === null ? null : 'Algebra basics') : spec.topicTitle;
  return { attempt, topicTitle, questions: built.map((item) => item.question), answers: built.map((item) => item.answer) };
}

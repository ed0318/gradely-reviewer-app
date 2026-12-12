import type { AttemptAnswer, AttemptQuestion, QuestionType } from '@/db/records';
import type { WeakSpotsJudgedItem, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import type { AttemptContent } from '../weakSpots';

/** Test-only builders for Weak spots: an attempt whose items were answered right, wrong or (an essay) not yet marked. */

export type Outcome = 'right' | 'wrong' | 'blank' | 'pending';
export type ItemSpec = { text: string; type?: QuestionType; outcome: Outcome };

let nextId = 0;

function buildItem(attemptId: string, position: number, spec: ItemSpec): WeakSpotsJudgedItem {
  const type = spec.type ?? 'identification';
  const id = `${attemptId}-q${position}-${(nextId += 1)}`;
  const base = { attemptQuestionId: id, attemptId, type, question: spec.text };
  const asked =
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
  return { ...asked, givenAnswer: given[spec.outcome][type], isCorrect: isMarkedEssay ? spec.outcome === 'right' : null };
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
  const topicId = spec.topicId === undefined ? 'topic-1' : spec.topicId;
  const topicTitle = spec.topicTitle === undefined ? (topicId === null ? null : 'Algebra basics') : spec.topicTitle;
  const attempt: WeakSpotsWindowAttempt = {
    id: spec.id,
    examId: spec.examId ?? 'exam-1',
    examName: spec.examName ?? 'Quiz 1',
    topicId,
    topicTitle,
    attemptNumber: spec.attemptNumber ?? 1,
    finishedAt: spec.finishedAt,
    score: spec.score === undefined ? 5 : spec.score,
    totalPoints: spec.totalPoints === undefined ? 10 : spec.totalPoints,
  };
  return { attempt, items: spec.items.map((item, index) => buildItem(spec.id, index + 1, item)) };
}

/** The same items as the full question and answer rows Results reads, to hold the Weak spots count against Results'. */
export function toQuestionsAndAnswers(content: AttemptContent): { questions: AttemptQuestion[]; answers: AttemptAnswer[] } {
  return {
    questions: content.items.map((item, position) => ({ id: item.attemptQuestionId, attemptId: item.attemptId, position, type: item.type, question: item.question, point: 1, answer: item.answer, choices: item.choices })),
    answers: content.items.map((item) => ({ id: `${item.attemptQuestionId}-answer`, attemptQuestionId: item.attemptQuestionId, givenAnswer: item.givenAnswer, isCorrect: item.isCorrect, isFlagged: false })),
  };
}

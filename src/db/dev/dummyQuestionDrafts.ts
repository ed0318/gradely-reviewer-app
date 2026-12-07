import { QUESTION_TYPES, type QuestionType, type TopicQuestion } from '../records';

/**
 * DEV ONLY. The question builders the dummy topics share: a `Draft` knows its
 * type and how to become a `TopicQuestion` once it has an id and a place.
 */

export type Draft = { type: QuestionType; build: (id: string, topicId: string, sortingOrder: number) => TopicQuestion };

export const multiple = (question: string, choices: string[], correctIndex: number, point = 1): Draft => ({
  type: 'multiple',
  build: (id, topicId, sortingOrder) => ({
    id,
    topicId,
    question,
    point,
    sortingOrder,
    type: 'multiple',
    choices: choices.map((choiceText, index) => ({ id: `${id}:c${index}`, choiceText, isCorrect: index === correctIndex })),
  }),
});

export const trueFalse = (question: string, answerIsTrue: boolean, point = 1): Draft => ({
  type: 'truefalse',
  build: (id, topicId, sortingOrder) => ({ id, topicId, question, point, sortingOrder, type: 'truefalse', answerIsTrue }),
});

export const identification = (question: string, answer: string, point = 1): Draft => ({
  type: 'identification',
  build: (id, topicId, sortingOrder) => ({ id, topicId, question, point, sortingOrder, type: 'identification', answer }),
});

export const essay = (question: string, answerGuide: string | null, lines: number, point = 5): Draft => ({
  type: 'essay',
  build: (id, topicId, sortingOrder) => ({ id, topicId, question, point, sortingOrder, type: 'essay', answerGuide, lines }),
});

const typeRank = (type: QuestionType) => QUESTION_TYPES.indexOf(type);

/** Builds the questions in section order, which is how a topic keeps `sorting_order`. */
export function buildQuestions(topicId: string, drafts: Draft[]): TopicQuestion[] {
  const ordered = drafts
    .map((draft, index) => ({ draft, index }))
    .sort((a, b) => typeRank(a.draft.type) - typeRank(b.draft.type) || a.index - b.index);
  return ordered.map(({ draft, index }, sortingOrder) => draft.build(`${topicId}:q${index + 1}`, topicId, sortingOrder));
}

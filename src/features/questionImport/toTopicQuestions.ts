import type { QuestionChoice, TopicQuestion } from '@/db/records';
import type { MakeId } from '@/features/questions/questionDraft';
import type { ImportedQuestion } from './questionSheet';

/** The letter 'A' to 'F' as a position: 'B' is 1. */
const letterIndex = (letter: string): number => letter.charCodeAt(0) - 65;

function toChoices(question: ImportedQuestion, makeId: MakeId): QuestionChoice[] {
  const correctAt = letterIndex(question.answer);
  return question.choices.map((choiceText, index) => ({ id: makeId(), choiceText, isCorrect: index === correctAt }));
}

function toTopicQuestion(question: ImportedQuestion, topicId: string, makeId: MakeId): TopicQuestion {
  // The repository gives the question its place, so `sortingOrder` is a placeholder here.
  const base = { id: makeId(), topicId, question: question.prompt, point: question.points, sortingOrder: 0 };
  switch (question.type) {
    case 'multiple':
      return { ...base, type: 'multiple', choices: toChoices(question, makeId) };
    case 'truefalse':
      return { ...base, type: 'truefalse', answerIsTrue: question.answer === 'TRUE' };
    case 'identification':
      return { ...base, type: 'identification', answer: question.answer };
    case 'essay':
      return { ...base, type: 'essay', answerGuide: question.answer.trim() || null, lines: question.lines };
  }
}

/** What a parsed sheet becomes on a topic, in sheet order. Pure: ids come from `makeId`. */
export function toTopicQuestions(questions: readonly ImportedQuestion[], topicId: string, makeId: MakeId): TopicQuestion[] {
  return questions.map((question) => toTopicQuestion(question, topicId, makeId));
}

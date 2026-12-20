import type { QuestionChoice, TopicQuestion } from '@/db/records';
import { buildQuestionContentKey } from '@/lib/questionContentKey';
import type { TemplateItem } from './templateTypes';

/** A template question is worth one point, as a question the person writes starts out. */
const TEMPLATE_QUESTION_POINT = 1;

/**
 * One template item as a question to store: fresh ids and nothing that marks it as a template question (it is stored exactly like one typed by hand). The
 * place (`sortingOrder`) is the database's to give when it is appended.
 */
export function toQuestionDraft(item: TemplateItem, topicId: string, makeId: () => string): TopicQuestion {
  const base = { id: makeId(), topicId, question: item.question, point: TEMPLATE_QUESTION_POINT, sortingOrder: 0 };
  if (item.type === 'truefalse') return { ...base, type: 'truefalse', answerIsTrue: item.answerIsTrue === true };
  const choices: QuestionChoice[] = (item.choices ?? []).map((choice) => ({ id: makeId(), choiceText: choice.text, isCorrect: choice.isCorrect }));
  return { ...base, type: 'multiple', choices };
}

/** The content key of a template item, the same function the topic's own questions are keyed by: how "already in this topic" is found. */
export function buildTemplateItemKey(item: TemplateItem): string {
  return buildQuestionContentKey({ type: item.type, question: item.question, choices: item.choices?.map((choice) => ({ choiceText: choice.text })) });
}

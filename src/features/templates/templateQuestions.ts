import type { TemplateQuestionDraft } from '@/db/repositories/templateImport';
import type { QuestionChoice } from '@/db/records';
import type { Template, TemplateItem } from './templateTypes';

/** A template question is worth one point, as a question the person writes starts out. */
const TEMPLATE_QUESTION_POINT = 1;

/**
 * One template item as a question to store: fresh ids, the item's id kept as `templateItemId` (what locks it). The
 * place (`sortingOrder`) is the database's to give when it is appended.
 */
export function toQuestionDraft(item: TemplateItem, topicId: string, makeId: () => string): TemplateQuestionDraft {
  const base = { id: makeId(), topicId, question: item.question, point: TEMPLATE_QUESTION_POINT, sortingOrder: 0, templateItemId: item.id };
  if (item.type === 'truefalse') return { ...base, type: 'truefalse', answerIsTrue: item.answerIsTrue === true };
  const choices: QuestionChoice[] = (item.choices ?? []).map((choice) => ({ id: makeId(), choiceText: choice.text, isCorrect: choice.isCorrect }));
  return { ...base, type: 'multiple', choices };
}

/** The items the person ticked, in the template's own order. */
export function selectItemsById(template: Template, itemIds: ReadonlySet<string>): TemplateItem[] {
  return template.items.filter((item) => itemIds.has(item.id));
}

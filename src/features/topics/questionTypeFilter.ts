import { QUESTION_TYPES, type QuestionType } from '@/db/records';
import type { NumberedQuestion, QuestionCounts } from '@/db/repositories/questionList';
import { sumCounts } from '@/features/questions/questionListRows';
import { TYPE_LABEL } from '@/features/questions/questionRules';

/** Which questions the topic screen lists: all of them, or one type. */
export type QuestionTypeFilter = 'all' | QuestionType;

/** The choices in the filter menu, in order. */
export const QUESTION_TYPE_FILTERS: readonly QuestionTypeFilter[] = ['all', ...QUESTION_TYPES];

/** The loaded rows of the chosen type, in their order and with their whole-topic numbers. `all` returns the same array. */
export function filterRowsByType(rows: NumberedQuestion[], filter: QuestionTypeFilter): NumberedQuestion[] {
  if (filter === 'all') return rows;
  return rows.filter((row) => row.question.type === filter);
}

/** How many questions the filter ends up showing, loaded or not (the counts follow the search). */
export function countForFilter(counts: QuestionCounts, filter: QuestionTypeFilter): number {
  return filter === 'all' ? sumCounts(counts) : counts[filter];
}

/**
 * True once every question of the chosen type is among the loaded rows. Count-based, so it does not
 * depend on the order the sections are stored in. `all` needs no fill.
 */
export function isFilterLoaded(rows: NumberedQuestion[], counts: QuestionCounts, filter: QuestionTypeFilter): boolean {
  if (filter === 'all') return true;
  return filterRowsByType(rows, filter).length >= counts[filter];
}

/** "multiple choice", "essay": the type as it reads inside a sentence. */
export const describeTypeWord = (type: QuestionType): string => TYPE_LABEL[type].toLowerCase();

/**
 * The line under the search row when the search or the type narrows the list:
 * "2 of 40 questions", "6 of 40 questions · essay", "6 questions · essay", "1 question".
 * Null when nothing narrows the list or nothing shows (the empty state says it then).
 * `shown` is what matches the search and the type; `total` is the whole topic.
 */
export function describeNarrowedCount({ shown, total, filter }: { shown: number; total: number; filter: QuestionTypeFilter }): string | null {
  if (shown <= 0) return null;
  if (filter === 'all' && shown >= total) return null;
  const typeSuffix = filter === 'all' ? '' : ` · ${describeTypeWord(filter)}`;
  if (shown >= total) return `${shown} ${shown === 1 ? 'question' : 'questions'}${typeSuffix}`;
  return `${shown} of ${total} ${total === 1 ? 'question' : 'questions'}${typeSuffix}`;
}

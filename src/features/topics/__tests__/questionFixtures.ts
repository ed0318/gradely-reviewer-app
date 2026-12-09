import type { QuestionType, TopicQuestion } from '@/db/records';
import type { NumberedQuestion, QuestionCounts } from '@/db/repositories/questionList';

/** Test-only: a topic stored in section order, as the screen reads it. */
export function buildTopicRows(sizes: Partial<QuestionCounts>): NumberedQuestion[] {
  const order: QuestionType[] = ['multiple', 'truefalse', 'identification', 'essay'];
  const rows: NumberedQuestion[] = [];
  for (const type of order) {
    for (let index = 0; index < (sizes[type] ?? 0); index += 1) {
      const id = `${type}-${index + 1}`;
      const base = { id, topicId: 'topic-1', question: `Question ${id}`, point: 1, sortingOrder: rows.length };
      const question: TopicQuestion =
        type === 'multiple'
          ? { ...base, type, choices: [] }
          : type === 'truefalse'
            ? { ...base, type, answerIsTrue: true }
            : type === 'identification'
              ? { ...base, type, answer: 'A' }
              : { ...base, type, answerGuide: null, lines: 3 };
      rows.push({ question, number: rows.length + 1 });
    }
  }
  return rows;
}

export const countsOf = (sizes: Partial<QuestionCounts>): QuestionCounts => ({ multiple: 0, truefalse: 0, identification: 0, essay: 0, ...sizes });

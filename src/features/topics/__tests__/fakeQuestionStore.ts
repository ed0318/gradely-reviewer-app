import { vi } from 'vitest';
import { QUESTION_TYPES } from '@/db/records';
import type { NumberedQuestion, QuestionCounts, QuestionListRequest } from '@/db/repositories/questionList';

/**
 * Test-only: the question repository over an array, so a hook that pages through a topic runs on Node.
 * Rows are in section order, as the SQL returns them. A later page can be
 * made to fail or to wait; a re-read of the first page can be made to fail too.
 */
export function createFakeQuestionStore(rows: NumberedQuestion[]) {
  let failuresLeft = 0;
  let firstPageFailuresLeft = 0;
  let gate: Promise<void> | null = null;
  const pageOffsets: number[] = [];
  const matching = (search: string) => rows.filter((row) => row.question.question.toLowerCase().includes(search.trim().toLowerCase()));

  return {
    pageOffsets,
    /** The next `count` pages after the first fail. */
    failNextPages(count = 1) {
      failuresLeft = count;
    },
    /** The next `count` reads of the first page fail (a re-read; the screen's first read is already in). */
    failNextFirstPages(count = 1) {
      firstPageFailuresLeft = count;
    },
    /** Pages after the first wait until the returned function is called. */
    holdPages() {
      let open!: () => void;
      gate = new Promise<void>((resolve) => {
        open = resolve;
      });
      return () => {
        gate = null;
        open();
      };
    },
    listQuestionsPage: vi.fn(async (_database: unknown, _topicId: string, request: QuestionListRequest) => {
      if (request.offset === 0 && firstPageFailuresLeft > 0) {
        firstPageFailuresLeft -= 1;
        throw new Error('re-read failed');
      }
      if (request.offset > 0) {
        pageOffsets.push(request.offset);
        if (gate) await gate;
        if (failuresLeft > 0) {
          failuresLeft -= 1;
          throw new Error('read failed');
        }
      }
      return matching(request.search).slice(request.offset, request.offset + request.limit);
    }),
    countQuestionsByTypeWithTotal: vi.fn(async (_database: unknown, _topicId: string, search = '') => {
      const countOf = (list: typeof rows) => {
        const counts = Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0])) as QuestionCounts;
        for (const row of list) counts[row.question.type] += 1;
        return counts;
      };
      return { matching: countOf(matching(search)), whole: countOf(rows) };
    }),
  };
}

export type FakeQuestionStore = ReturnType<typeof createFakeQuestionStore>;

/** The store the mocked repository reads from; a test sets it before rendering. */
export const fakeStoreHolder: { current: FakeQuestionStore } = { current: createFakeQuestionStore([]) };

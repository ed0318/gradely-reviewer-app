import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_TYPES, type TopicQuestion } from '@/db/records';
import type { NumberedQuestion, QuestionCounts, QuestionListRequest } from '@/db/repositories/questionList';
import { buildTopicRows } from './questionFixtures';
import { fakeStoreHolder, type FakeQuestionStore } from './fakeQuestionStore';

/**
 * The fill loop of the type filter (option B) where it can stall or go wrong: a re-read that
 * drops a page in flight, a call skipped while a re-read runs, a re-read that fails, a page that
 * fails after some rows show, a topic at the import limit, a type chosen before the first read,
 * a search typed mid-fill, search plus filter counts, and a delete while a page is being read.
 *
 * The store here keeps whole-topic numbers live (a delete renumbers what follows, as the SQL does),
 * takes each page's snapshot when the read is issued (one SQLite connection runs statements in the
 * order they were sent), and can hold or fail the re-read at offset 0.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: () => Promise.resolve({}) }));
vi.mock('@/db/repositories/questionList', async () => {
  const { fakeStoreHolder: holder } = await import('./fakeQuestionStore');
  return {
    listQuestionsPage: (...args: Parameters<typeof holder.current.listQuestionsPage>) => holder.current.listQuestionsPage(...args),
  };
});
vi.mock('@/db/repositories/questionCountReads', async () => {
  const { fakeStoreHolder: holder } = await import('./fakeQuestionStore');
  return {
    countQuestionsByTypeWithTotal: (...args: Parameters<typeof holder.current.countQuestionsByTypeWithTotal>) => holder.current.countQuestionsByTypeWithTotal(...args),
  };
});

const { invalidateQueries } = await import('@/lib/query');
const { renderHook, cleanupHooks, settle, deferred } = await import('@/testing/hookHarness');
const { useTopicQuestions } = await import('@/features/questions/hooks/useTopicQuestions');
const { useQuestionTypeFilter } = await import('../hooks/useQuestionTypeFilter');

function createLiveStore(initial: NumberedQuestion[]) {
  const questions: TopicQuestion[] = initial.map((row) => row.question);
  const pageOffsets: number[] = [];
  let pageGate: Promise<void> | null = null;
  let rereadGate: Promise<void> | null = null;
  const failures = new Map<number, number>();
  const heldOffsets = new Map<number, Promise<void>>();
  const matching = (search: string): NumberedQuestion[] =>
    questions
      .map((question, index) => ({ question, number: index + 1 }))
      .filter((row) => row.question.question.toLowerCase().includes(search.trim().toLowerCase()));

  return {
    questions,
    pageOffsets,
    holdPages() {
      const gate = deferred<void>();
      pageGate = gate.promise;
      return () => {
        pageGate = null;
        gate.resolve();
      };
    },
    /** Only the read at this offset waits (its snapshot is still taken when it is sent). */
    holdPageAt(offset: number) {
      const gate = deferred<void>();
      heldOffsets.set(offset, gate.promise);
      return () => {
        heldOffsets.delete(offset);
        gate.resolve();
      };
    },
    /** The next re-read (a read at offset 0) waits; the returned functions let it land or fail. */
    holdNextReread() {
      const gate = deferred<void>();
      rereadGate = gate.promise;
      return { pass: () => gate.resolve(), fail: () => gate.reject(new Error('re-read failed')) };
    },
    /** The read at this offset fails `times` times. */
    failPageAt(offset: number, times = 1) {
      failures.set(offset, times);
    },
    listQuestionsPage: vi.fn(async (_database: unknown, _topicId: string, request: QuestionListRequest) => {
      const snapshot = matching(request.search).slice(request.offset, request.offset + request.limit);
      if (request.offset === 0) {
        const gate = rereadGate;
        rereadGate = null;
        if (gate) await gate;
        return snapshot;
      }
      pageOffsets.push(request.offset);
      if (pageGate) await pageGate;
      const held = heldOffsets.get(request.offset);
      if (held) await held;
      const failuresLeft = failures.get(request.offset) ?? 0;
      if (failuresLeft > 0) {
        failures.set(request.offset, failuresLeft - 1);
        throw new Error('read failed');
      }
      return snapshot;
    }),
    countQuestionsByTypeWithTotal: vi.fn(async (_database: unknown, _topicId: string, search = '') => {
      const countOf = (list: NumberedQuestion[]) => {
        const counts = Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0])) as QuestionCounts;
        for (const row of list) counts[row.question.type] += 1;
        return counts;
      };
      return { matching: countOf(matching(search)), whole: countOf(matching('')) };
    }),
  };
}

let store: ReturnType<typeof createLiveStore>;
const install = (sizes: Partial<QuestionCounts>) => {
  store = createLiveStore(buildTopicRows(sizes));
  fakeStoreHolder.current = store as unknown as FakeQuestionStore;
};

function draw(initialSearch = '') {
  let search = initialSearch;
  const hook = renderHook(() => {
    const questions = useTopicQuestions('topic-1', search);
    const filter = useQuestionTypeFilter(questions, search);
    return { questions, filter };
  });
  return {
    hook,
    setSearch: (next: string) => {
      search = next;
      hook.rerender();
    },
  };
}

/** What the editor would number each shown row: its place in the topic now. */
const expectNumbersMatchTopic = (rows: readonly NumberedQuestion[]) => {
  const placeOf = new Map(store.questions.map((question, index) => [question.id, index + 1]));
  expect(rows.map((row) => [row.question.id, row.number])).toEqual(rows.map((row) => [row.question.id, placeOf.get(row.question.id)]));
  expect(new Set(rows.map((row) => row.question.id)).size).toBe(rows.length);
};

const BIG_TOPIC = { multiple: 60, truefalse: 30, identification: 40, essay: 20 };
const ids = (rows: readonly NumberedQuestion[]) => rows.map((row) => row.question.id);
const range = (type: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `${type}-${from + index}`);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  install(BIG_TOPIC);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('the fill when a re-read gets in its way', () => {
  it('a page dropped by a re-read (the screen came back mid-fill) does not stop the fill: all 20 essays arrive', async () => {
    const { hook } = draw();
    await settle(100);
    const open = store.holdPages();
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    expect(store.pageOffsets).toEqual([10]);
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    open();
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(range('essay', 1, 20));
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.hasFillFailed).toBe(false);
    expectNumbersMatchTopic(hook.result.filter.rows);
  });

  it('a type chosen while a re-read runs (its first call is skipped) fills once the re-read lands', async () => {
    const { hook } = draw();
    await settle(100);
    const reread = store.holdNextReread();
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    await settle(20);
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    expect(hook.result.filter.isFilling).toBe(true);
    reread.pass();
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(range('essay', 1, 20));
    expect(hook.result.filter.isFilling).toBe(false);
  });

  // Regression guard: before the fix of 9 Dec a skipped call followed by a failed re-read changed
  // no state, so the fill never ran again and "Loading essay questions" spun with nothing reading.
  it('a type chosen while a re-read runs, and that re-read fails: the fill finishes or offers Try again, never a spinner with nothing reading', async () => {
    const { hook } = draw();
    await settle(100);
    const reread = store.holdNextReread();
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    await settle(20);
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    reread.fail();
    await settle(300);
    const { rows, isFilling, hasFillFailed } = hook.result.filter;
    const isDone = rows.length === 20 && !isFilling;
    expect({ isDone, hasFillFailed, isFilling, pageReads: store.pageOffsets.length }).toMatchObject(isDone ? { isDone: true } : { hasFillFailed: true, isFilling: false });
  });

  // Regression guard, same root: the page in flight is dropped as stale and the re-read that
  // replaced it fails; the fill must still end in rows or Try again.
  it('a page dropped by a re-read that then fails: the fill finishes or offers Try again, never a spinner with nothing reading', async () => {
    const { hook } = draw();
    await settle(100);
    const open = store.holdPages();
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    const reread = store.holdNextReread();
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    open();
    await settle(50);
    reread.fail();
    await settle(300);
    const { rows, isFilling, hasFillFailed } = hook.result.filter;
    const isDone = rows.length === 20 && !isFilling;
    expect({ isDone, hasFillFailed, isFilling, pageReads: store.pageOffsets.length }).toMatchObject(isDone ? { isDone: true } : { hasFillFailed: true, isFilling: false });
  });
});

describe('the fill when a page fails', () => {
  it('a page failing after some rows of the type show: those rows stay, the fill stops, and Try again reads only the page that failed', async () => {
    // Identification is rows 51 to 90 here: the fill page at 10 brings the first 20 of them, the page at 70 the last 20.
    install({ multiple: 20, truefalse: 30, identification: 40, essay: 60 });
    const { hook } = draw();
    await settle(100);
    store.failPageAt(70);
    hook.result.filter.chooseFilter('identification');
    await settle(300);
    expect(store.pageOffsets).toEqual([10, 70]);
    expect(hook.result.filter.rows).toHaveLength(20);
    expect(hook.result.filter).toMatchObject({ hasFillFailed: true, isFilling: false });

    hook.result.filter.retryFill();
    await settle(300);
    expect(store.pageOffsets).toEqual([10, 70, 70]);
    expect(ids(hook.result.filter.rows)).toEqual(range('identification', 1, 40));
    expect(hook.result.filter.hasFillFailed).toBe(false);
  });

  it('a Try again that fails again stops again, with no loop of reads', async () => {
    const { hook } = draw();
    await settle(100);
    store.failPageAt(70, 2);
    hook.result.filter.chooseFilter('essay');
    await settle(200);
    hook.result.filter.retryFill();
    await settle(300);
    expect(store.pageOffsets).toEqual([10, 70, 70]);
    expect(hook.result.filter).toMatchObject({ hasFillFailed: true, isFilling: false });
    expect(hook.result.filter.rows).toHaveLength(0);
  });
});

describe('the fill at the edges', () => {
  it('a 500-question topic (the import limit), Essay last: 9 reads (10, then 60 at a time), every essay with its whole-topic number', async () => {
    install({ multiple: 200, truefalse: 100, identification: 100, essay: 100 });
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    await settle(800);
    expect(store.pageOffsets).toEqual([10, 70, 130, 190, 250, 310, 370, 430, 490]);
    expect(ids(hook.result.filter.rows)).toEqual(range('essay', 1, 100));
    expect(hook.result.filter.rows[0].number).toBe(401);
    expect(hook.result.filter.rows[99].number).toBe(500);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.countText).toBe('100 of 500 questions · essay');
  });

  it('a type chosen before the first read is done waits for it, then fills', async () => {
    const { hook } = draw();
    hook.result.filter.chooseFilter('essay');
    expect(hook.result.questions.status).toBe('loading');
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.isFilterDisabled).toBe(true);
    await settle(300);
    expect(hook.result.filter.rows).toHaveLength(20);
    expect(hook.result.filter.isFilling).toBe(false);
  });

  it('a search typed mid-fill drops the old page: only rows that match the new search show', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    const open = store.holdPages();
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    setSearch('essay-1');
    open();
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(['essay-1', ...range('essay', 10, 19)]);
    expect(hook.result.filter.isFilling).toBe(false);
    expectNumbersMatchTopic(hook.result.filter.rows);
  });
});

describe('search and the filter together (AC5)', () => {
  const countsOf = (hook: ReturnType<typeof draw>['hook']) => Object.fromEntries(hook.result.filter.options.map((option) => [option.value, [option.count, option.isDisabled]]));

  it('the menu counts follow the search, All is their sum, and a type with no match is dimmed', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    setSearch('Question essay');
    await settle(100);
    expect(countsOf(hook)).toEqual({ all: [20, false], multiple: [0, true], truefalse: [0, true], identification: [0, true], essay: [20, false] });
    expect(hook.result.filter.countText).toBe('20 of 150 questions');
  });

  it('a search over several types: each count is that type among the matches, and the count line names the type', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    // "-1" then nothing or one more digit: 1 and 10 to 19 of each type.
    setSearch('-1');
    await settle(100);
    expect(countsOf(hook)).toEqual({ all: [44, false], multiple: [11, false], truefalse: [11, false], identification: [11, false], essay: [11, false] });
    hook.result.filter.chooseFilter('identification');
    await settle(100);
    expect(hook.result.filter.rows).toHaveLength(11);
    expect(hook.result.filter.countText).toBe('11 of 150 questions · identification');
  });

  it('the chosen type stays tappable when a search leaves it none, and nothing fills', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('truefalse');
    await settle(100);
    setSearch('Question essay');
    await settle(200);
    expect(countsOf(hook).truefalse).toEqual([0, false]);
    expect(hook.result.filter.rows).toHaveLength(0);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.countText).toBeNull();
  });

  it('clearing the search brings every row of the chosen type back', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    setSearch('essay-2');
    await settle(200);
    expect(ids(hook.result.filter.rows)).toEqual(['essay-2', 'essay-20']);
    setSearch('');
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(range('essay', 1, 20));
    expect(hook.result.filter.countText).toBe('20 of 150 questions · essay');
  });
});

describe('delete and Undo with a filter on (AC6)', () => {
  const removeFromStore = (question: TopicQuestion) => {
    store.questions.splice(store.questions.findIndex((item) => item.id === question.id), 1);
  };

  it('delete under a search and a type: the row leaves, the type and All counts drop, the count line follows', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    setSearch('-1');
    hook.result.filter.chooseFilter('essay');
    await settle(200);
    const removed = hook.result.filter.rows[0];
    removeFromStore(removed.question);
    hook.result.questions.applyRemoved(removed.question);
    await settle(100);
    expect(hook.result.filter.rows).toHaveLength(10);
    expect(hook.result.filter.options.find((option) => option.value === 'essay')?.count).toBe(10);
    expect(hook.result.filter.options.find((option) => option.value === 'all')?.count).toBe(43);
    expect(hook.result.filter.countText).toBe('10 of 149 questions · essay');
    expectNumbersMatchTopic(hook.result.filter.rows);
  });

  it('Undo of the last question of the type brings the row back in place and Essay back in the menu', async () => {
    install({ multiple: 3, essay: 1 });
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    const removed = hook.result.filter.rows[0];
    hook.result.questions.applyRemoved(removed.question);
    await settle(50);
    expect(hook.result.filter.rows).toHaveLength(0);
    hook.result.questions.applyRestored(removed);
    await settle(50);
    expect(hook.result.filter.rows).toEqual([removed]);
    expect(hook.result.filter.options.find((option) => option.value === 'essay')).toMatchObject({ count: 1, isDisabled: false });
    expect(hook.result.filter.isFilling).toBe(false);
  });

  // A page read before a delete (or an Undo) is dropped and read again from the corrected offset,
  // so its rows neither keep the old numbers nor leave one question skipped or doubled.
  it('a delete while the next page is being read: every shown number still matches the topic, no row lost or doubled', async () => {
    // Identification is rows 51 to 90: the fill page at 10 brings 20 of them, the page at 70 is being read.
    install({ multiple: 20, truefalse: 30, identification: 40, essay: 60 });
    const { hook } = draw();
    await settle(100);
    const open = store.holdPageAt(70);
    hook.result.filter.chooseFilter('identification');
    await settle(200);
    expect(hook.result.filter.rows).toHaveLength(20);
    expect(store.pageOffsets).toEqual([10, 70]);
    const removed = hook.result.filter.rows[0];
    removeFromStore(removed.question);
    hook.result.questions.applyRemoved(removed.question);
    open();
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(range('identification', 2, 40));
    expectNumbersMatchTopic(hook.result.filter.rows);
  });

  it('an Undo while the page after a delete is being read: the page is read again, no row lost or doubled', async () => {
    install({ multiple: 20, truefalse: 30, identification: 40, essay: 60 });
    const { hook } = draw();
    await settle(100);
    const openFirst = store.holdPageAt(70);
    const openAfterDelete = store.holdPageAt(69);
    hook.result.filter.chooseFilter('identification');
    await settle(200);
    const removed = hook.result.filter.rows[0];
    const position = removed.number - 1;
    removeFromStore(removed.question);
    hook.result.questions.applyRemoved(removed.question);
    await settle(50);
    expect(store.pageOffsets).toEqual([10, 70, 69]);
    store.questions.splice(position, 0, removed.question);
    hook.result.questions.applyRestored(removed);
    openAfterDelete();
    openFirst();
    await settle(300);
    expect(ids(hook.result.filter.rows)).toEqual(range('identification', 1, 40));
    expectNumbersMatchTopic(hook.result.filter.rows);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTopicRows } from './questionFixtures';
import { createFakeQuestionStore, fakeStoreHolder } from './fakeQuestionStore';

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

const { AccessibilityInfo } = await import('react-native');
const { invalidateQueries } = await import('@/lib/query');
const { renderHook, cleanupHooks, settle } = await import('@/testing/hookHarness');
const { useTopicQuestions } = await import('@/features/questions/hooks/useTopicQuestions');
const { useQuestionTypeFilter } = await import('../hooks/useQuestionTypeFilter');

type Snapshot = { rows: number; isFilling: boolean };

/** The screen's two hooks together, with every render's rows and fill flag recorded. */
function draw(search = '') {
  const snapshots: Snapshot[] = [];
  let currentSearch = search;
  const hook = renderHook(() => {
    const questions = useTopicQuestions('topic-1', currentSearch);
    const filter = useQuestionTypeFilter(questions, currentSearch);
    snapshots.push({ rows: filter.rows.length, isFilling: filter.isFilling });
    return { questions, filter };
  });
  return {
    hook,
    snapshots,
    setSearch: (next: string) => {
      currentSearch = next;
      hook.rerender();
    },
  };
}

const BIG_TOPIC = { multiple: 60, truefalse: 30, identification: 40, essay: 20 };
const rowIds = (hook: ReturnType<typeof draw>['hook']) => hook.result.filter.rows.map((row) => row.question.id);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows(BIG_TOPIC));
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('useQuestionTypeFilter', () => {
  it('starts on All and passes the rows through, with no fill', async () => {
    const { hook } = draw();
    await settle(100);
    expect(hook.result.filter.filter).toBe('all');
    expect(hook.result.filter.rows).toBe(hook.result.questions.rows);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.countText).toBeNull();
  });

  it('lists the five choices with their counts, an empty type dimmed and All always open', async () => {
    fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows({ multiple: 5, essay: 2 }));
    const { hook } = draw();
    await settle(100);
    expect(hook.result.filter.options.map((option) => [option.label, option.count, option.isDisabled])).toEqual([
      ['All', 7, false],
      ['Multiple choice', 5, false],
      ['True or false', 0, true],
      ['Identification', 0, true],
      ['Essay', 2, false],
    ]);
  });

  it('Essay in a 150-question topic: loads page by page until all 20 essays are in, never empty while it fills', async () => {
    const { hook, snapshots } = draw();
    await settle(100);
    snapshots.length = 0;
    hook.result.filter.chooseFilter('essay');
    await settle(200);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 70, 130]);
    expect(rowIds(hook)).toEqual(Array.from({ length: 20 }, (_, index) => `essay-${index + 1}`));
    expect(hook.result.filter.rows[0].number).toBe(131);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.hasFillFailed).toBe(false);
    expect(hook.result.filter.countText).toBe('20 of 150 questions · essay');
    // Whenever no row of the type showed, the fill was still running.
    expect(snapshots.filter((snapshot) => snapshot.rows === 0 && !snapshot.isFilling)).toEqual([]);
    expect(snapshots.some((snapshot) => snapshot.rows === 0 && snapshot.isFilling)).toBe(true);
  });

  it('a type that fills more than the first 10 reads one fill page of 60, then no more', async () => {
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('multiple');
    await settle(100);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
    expect(hook.result.filter.rows).toHaveLength(60);
    expect(hook.result.filter.isFilling).toBe(false);
  });

  it('a fill after two scroll pages continues from the rows loaded: reads of 60 from offset 20, no gap, no repeat', async () => {
    const { hook } = draw();
    await settle(100);
    await hook.result.questions.loadMore();
    await settle(50);
    expect(hook.result.questions.rows).toHaveLength(20);
    hook.result.filter.chooseFilter('essay');
    await settle(300);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 20, 80, 140]);
    expect(rowIds(hook)).toEqual(Array.from({ length: 20 }, (_, index) => `essay-${index + 1}`));
    const numbers = hook.result.questions.rows.map((row) => row.number);
    expect(numbers).toEqual(Array.from({ length: numbers.length }, (_, index) => index + 1));
  });

  it('says the choice aloud, with the count', async () => {
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('truefalse');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing true or false questions, 30');
    hook.result.filter.chooseFilter('all');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing all questions, 150');
  });

  it('a failed page stops the fill, keeps what is loaded, and retryFill finishes it', async () => {
    const { hook } = draw();
    await settle(100);
    fakeStoreHolder.current.failNextPages(1);
    hook.result.filter.chooseFilter('essay');
    await settle(200);
    expect(hook.result.filter.hasFillFailed).toBe(true);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.rows).toHaveLength(0);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);

    hook.result.filter.retryFill();
    await settle(200);
    expect(hook.result.filter.hasFillFailed).toBe(false);
    expect(hook.result.filter.rows).toHaveLength(20);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 10, 70, 130]);
  });

  it('a re-read that fails in the middle of a fill ends it with a failure, and retryFill completes it', async () => {
    const { hook } = draw();
    await settle(100);
    const open = fakeStoreHolder.current.holdPages();
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    expect(hook.result.filter.isFilling).toBe(true);

    // The screen comes back into view while the page is out: it is re-read, and that read fails.
    fakeStoreHolder.current.failNextFirstPages(1);
    hook.blur();
    invalidateQueries('questions');
    hook.focus();
    await settle(50);
    open();
    await settle(200);
    expect(hook.result.filter.hasFillFailed).toBe(true);
    expect(hook.result.filter.isFilling).toBe(false);

    hook.result.filter.retryFill();
    await settle(200);
    expect(hook.result.filter.hasFillFailed).toBe(false);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.rows).toHaveLength(20);
  });

  it('delete and Undo while filtered keep the counts and rows right, with no re-read', async () => {
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('truefalse');
    await settle(200);
    expect(hook.result.filter.rows).toHaveLength(30);
    const readsBefore = fakeStoreHolder.current.listQuestionsPage.mock.calls.length;

    const removed = hook.result.filter.rows[4];
    hook.result.questions.applyRemoved(removed.question);
    await settle(100);
    expect(hook.result.filter.rows).toHaveLength(29);
    expect(hook.result.filter.options.find((option) => option.value === 'truefalse')?.count).toBe(29);
    expect(hook.result.filter.rows[4].number).toBe(removed.number);
    expect(hook.result.filter.countText).toBe('29 of 149 questions · true or false');

    hook.result.questions.applyRestored(removed);
    await settle(100);
    expect(hook.result.filter.rows).toHaveLength(30);
    expect(hook.result.filter.rows[4].question.id).toBe(removed.question.id);
    expect(hook.result.filter.countText).toBe('30 of 150 questions · true or false');
    expect(fakeStoreHolder.current.listQuestionsPage.mock.calls).toHaveLength(readsBefore);
  });

  it('deleting the last question of the type leaves an empty, finished list', async () => {
    fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows({ multiple: 3, essay: 1 }));
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    hook.result.questions.applyRemoved(hook.result.filter.rows[0].question);
    await settle(100);
    expect(hook.result.filter.rows).toHaveLength(0);
    expect(hook.result.filter.isFilling).toBe(false);
    expect(hook.result.filter.options.find((option) => option.value === 'essay')).toMatchObject({ count: 0, isDisabled: false });
  });

  it('a new search restarts the fill, and the counts follow the search', async () => {
    const { hook, setSearch } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    await settle(200);
    setSearch('essay-1');
    await settle(200);
    // essay-1 and essay-10 to essay-19: 11 of the 20 essays match.
    expect(hook.result.filter.rows).toHaveLength(11);
    expect(hook.result.filter.options.find((option) => option.value === 'all')?.count).toBe(11);
    expect(hook.result.filter.isFilling).toBe(false);
  });

  it('sets nothing after the screen closes in the middle of a fill', async () => {
    const { hook } = draw();
    await settle(100);
    const open = fakeStoreHolder.current.holdPages();
    hook.result.filter.chooseFilter('essay');
    await settle(50);
    expect(hook.result.filter.isFilling).toBe(true);
    hook.unmount();
    open();
    await settle(200);
    expect(hook.setsAfterUnmount).toBe(0);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
  });

  it('resetFilter goes back to All without a word', async () => {
    const { hook } = draw();
    await settle(100);
    hook.result.filter.chooseFilter('essay');
    vi.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
    hook.result.filter.resetFilter();
    expect(hook.result.filter.filter).toBe('all');
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { buildMultipleQuestion } from '@/db/testing/fixtures';
import { createFakeQuestionStore, fakeStoreHolder } from '@/features/topics/__tests__/fakeQuestionStore';
import { buildTopicRows } from '@/features/topics/__tests__/questionFixtures';

/**
 * B1 for the question hooks (docs/specs/reviewer-query-layer.md, rules 1 to 7): the key, one read on open, none on a
 * refocus with nothing stale, a mark made while behind read once on return, a save put in place with no read,
 * `STALE` read once, and a close mid-read that stops the read and sets nothing.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/questionList', async () => {
  const { fakeStoreHolder: holder } = await import('@/features/topics/__tests__/fakeQuestionStore');
  return {
    listQuestionsPage: (...args: Parameters<typeof holder.current.listQuestionsPage>) => holder.current.listQuestionsPage(...args),
  };
});
vi.mock('@/db/repositories/questionCountReads', async () => {
  const { fakeStoreHolder: holder } = await import('@/features/topics/__tests__/fakeQuestionStore');
  return {
    countQuestionsByTypeWithTotal: (...args: Parameters<typeof holder.current.countQuestionsByTypeWithTotal>) => holder.current.countQuestionsByTypeWithTotal(...args),
  };
});
vi.mock('@/db/repositories/questions', () => ({ getQuestion: vi.fn() }));
vi.mock('@/db/repositories/questionOrder', () => ({ getQuestionPlace: vi.fn() }));
vi.mock('@/state/useDebouncedSave', () => ({ useDebouncedSave: () => ({ status: 'saved', schedule: vi.fn(), flush: vi.fn(async () => undefined) }) }));
vi.mock('../actions', () => ({ deleteQuestionAndRefreshLists: vi.fn(async () => undefined), moveQuestion: vi.fn(async () => true), saveQuestion: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getQuestion } = await import('@/db/repositories/questions');
const { getQuestionPlace } = await import('@/db/repositories/questionOrder');
const { invalidateQueries, updateQueryData } = await import('@/lib/query/queryInvalidation');
const { STALE } = await import('@/lib/query/queryKeys');
const { questionAddedToFeed, questionSavedInDetail, placeKnownInDetail } = await import('../cache');
const { useTopicQuestions } = await import('../hooks/useTopicQuestions');
const { useQuestionEditor } = await import('../hooks/useQuestionEditor');

const store = () => fakeStoreHolder.current;
const LIST = ['questions', 'list', { topicId: 'topic-1', search: '' }] as const;
const mount = (search = '') => renderHook(() => useTopicQuestions('topic-1', search));
const blank = (): TopicQuestion => ({ id: 'new', topicId: 'topic-1', question: '', point: 1, sortingOrder: 99, type: 'multiple', choices: [] });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows({ multiple: 15, essay: 10 }));
});

describe('useTopicQuestions on the query layer', () => {
  it('has the key ["questions","list",{topicId,search}] and reads the first page and the counts once on open', async () => {
    const hook = mount();
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(1);
    expect(store().countQuestionsByTypeWithTotal).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ status: 'ready', hasMore: true, totalCount: 25 });
    // Another topic or search is another list; this one is this list.
    invalidateQueries(['questions', 'list', { topicId: 'topic-2', search: '' }], ['questions', 'list', { topicId: 'topic-1', search: 'x' }]);
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(1);
    invalidateQueries([...LIST]);
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(2);
  });

  it('a search still gets the whole topic count, from the same one count read (it was two)', async () => {
    const hook = mount('essay');
    await settle();
    expect(store().countQuestionsByTypeWithTotal).toHaveBeenCalledTimes(1);
    expect(hook.result.totalCount).toBe(25);
  });

  it('coming back to the front with nothing stale reads nothing', async () => {
    const hook = mount();
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(1);
  });

  it('a mark made while behind reads nothing until it is in front, then once, keeping every row held', async () => {
    const hook = mount();
    await settle();
    await hook.result.loadMore();
    expect(hook.result.rows).toHaveLength(20);
    store().listQuestionsPage.mockClear();
    hook.blur();
    invalidateQueries('questions');
    await settle();
    expect(store().listQuestionsPage).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(1);
    expect(store().listQuestionsPage).toHaveBeenCalledWith({}, 'topic-1', { search: '', limit: 20, offset: 0 });
    expect(hook.result.rows).toHaveLength(20);
  });

  it('an add from the editor reaches the list behind with no read; a delete and Undo from the screen do too', async () => {
    const hook = mount();
    await settle();
    store().listQuestionsPage.mockClear();
    updateQueryData(['questions', 'list'], questionAddedToFeed(blank()));
    await settle();
    // Its place (number 16) is past the 10 rows held: the count and the size follow, and the next page brings it.
    expect(hook.result.rows).toHaveLength(10);
    expect(hook.result.hasMore).toBe(true);
    expect(hook.result.counts.multiple).toBe(16);
    expect(hook.result.totalCount).toBe(26);
    const removed = hook.result.rows[0];
    hook.result.applyRemoved(removed.question);
    hook.result.applyRestored(removed);
    await settle();
    expect(hook.result.rows[0].question.id).toBe(removed.question.id);
    expect(store().listQuestionsPage).not.toHaveBeenCalled();
  });

  it('STALE reads once', async () => {
    mount();
    await settle();
    updateQueryData(['questions', 'list'], () => STALE);
    await settle();
    expect(store().listQuestionsPage).toHaveBeenCalledTimes(2);
  });

  it('a page that lands after an add moved the rows is dropped, and the next page is read from the corrected offset', async () => {
    const hook = mount();
    await settle();
    const open = store().holdPages();
    const late = hook.result.loadMore();
    updateQueryData(['questions', 'list'], questionAddedToFeed(blank()));
    await settle();
    open();
    expect(await late).toBe('skipped');
    expect(hook.result.rows).toHaveLength(10);
    expect(await hook.result.loadMore()).toBe('loaded');
    expect(store().pageOffsets).toEqual([10, 10]);
    expect(hook.result.rows).toHaveLength(20);
  });

  it('maps a failed first read to error and Try again to loading, then ready', async () => {
    store().failNextFirstPages(1);
    const hook = mount();
    await settle();
    expect(hook.result.status).toBe('error');
    hook.result.retry();
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(hook.result.status).toBe('ready');
  });

  it('closing the screen mid-read stops the read and sets nothing', async () => {
    const hook = mount();
    hook.unmount();
    await settle();
    expect(store().listQuestionsPage).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useQuestionEditor on the query layer', () => {
  const PLACE: QuestionPlace = { number: 4, indexInSection: 1, sectionSize: 3 };
  const WRITTEN = buildMultipleQuestion({ id: 'q1', topicId: 't1', question: 'Ano ang kabisera?' });
  const DETAIL = ['questions', 'detail', { questionId: 'q1' }] as const;

  beforeEach(() => {
    vi.mocked(getQuestion).mockResolvedValue(WRITTEN);
    vi.mocked(getQuestionPlace).mockResolvedValue(PLACE);
  });

  it('has the key ["questions","detail",{questionId}], reads once, and coming back reads nothing', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.blur();
    hook.focus();
    invalidateQueries(['questions', 'detail', { questionId: 'other' }]);
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ loadStatus: 'ready', question: WRITTEN, place: PLACE });
  });

  it('a save and a new place go into the editor in place with no read, and what was typed stays', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.result.change({ kind: 'wording', text: 'Typed ñ' });
    updateQueryData([...DETAIL], questionSavedInDetail({ ...WRITTEN, question: 'Saved' } as TopicQuestion));
    updateQueryData([...DETAIL], placeKnownInDetail({ ...PLACE, number: 5 }));
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result.place).toMatchObject({ number: 5 });
    expect(hook.result.question?.question).toBe('Typed ñ');
  });

  it('STALE reads the question once more and still keeps what was typed', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.result.change({ kind: 'wording', text: 'Typed ñ' });
    updateQueryData([...DETAIL], () => STALE);
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(2);
    expect(hook.result.question?.question).toBe('Typed ñ');
  });

  it('closing the editor mid-read stops before the place read and sets nothing', async () => {
    const pending = deferred<TopicQuestion | null>();
    vi.mocked(getQuestion).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.unmount();
    pending.resolve(WRITTEN);
    await settle();
    expect(getQuestionPlace).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

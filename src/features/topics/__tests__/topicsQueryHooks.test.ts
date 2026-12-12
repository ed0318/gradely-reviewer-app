import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Topic, TopicListItem } from '@/db/records';
import { buildTopic } from '@/db/testing/fixtures';

/**
 * B1 for the topic hooks (docs/specs/reviewer-query-layer.md, rules 1 to 7): the key, one read on open, none on a
 * refocus with nothing stale, a mark made while the screen is behind read once on return, a save put in place with no
 * read, `STALE` read once, and a close mid-read that stops the read and sets nothing.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/topics', () => ({ listTopicsPage: vi.fn(), getTopic: vi.fn() }));
vi.mock('@/db/repositories/exams', () => ({ countExamsByTopic: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { listTopicsPage, getTopic } = await import('@/db/repositories/topics');
const { countExamsByTopic } = await import('@/db/repositories/exams');
const { invalidateQueries, updateQueryData, STALE } = await import('@/lib/query');
const { topicAddedToFeed, headerSavedInSummary } = await import('../cache');
const { useTopicsList } = await import('../hooks/useTopicsList');
const { useTopicSummary } = await import('../hooks/useTopicSummary');

const readPage = vi.mocked(listTopicsPage);
const item = (index: number): TopicListItem => ({ id: `t${index}`, title: `Topic ${index}`, subjectLabel: null, updatedAt: 1_000 - index, questionCount: index });
const NEW_TOPIC: TopicListItem = { id: 'new', title: 'New', subjectLabel: null, updatedAt: 5_000, questionCount: 0 };
const TOPIC = buildTopic({ id: 'topic-1', title: 'Algebra' });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  readPage.mockImplementation(async (_database, { limit, offset }) => Array.from({ length: Math.max(0, Math.min(limit, 25 - offset)) }, (_, index) => item(offset + index)));
  vi.mocked(getTopic).mockResolvedValue(TOPIC);
  vi.mocked(countExamsByTopic).mockResolvedValue(2);
});

describe('useTopicsList on the query layer', () => {
  it('has the key ["topics","list",{pageSize}] and reads once on open', async () => {
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
    // Another page size is another feed; the same one is this feed.
    invalidateQueries(['topics', 'list', { pageSize: 99 }]);
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
    invalidateQueries(['topics', 'list', { pageSize: 10 }]);
    await settle();
    expect(readPage).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('ready');
  });

  it('coming back to the front with nothing stale reads nothing', async () => {
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
  });

  it('a mark made while behind reads nothing until it is in front, then once, keeping every row held', async () => {
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    hook.result.loadMore();
    await settle();
    readPage.mockClear();
    hook.blur();
    invalidateQueries('topics');
    await settle();
    expect(readPage).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 20, offset: 0 });
    expect(hook.result.items).toHaveLength(20);
  });

  it('a new topic goes to the top of every feed held, whatever its page size, with no read', async () => {
    const strip = renderHook(() => useTopicsList(3));
    const tab = renderHook(() => useTopicsList(100_000));
    await settle();
    readPage.mockClear();
    updateQueryData(['topics', 'list'], topicAddedToFeed(NEW_TOPIC));
    await settle();
    expect(readPage).not.toHaveBeenCalled();
    expect(strip.result.items.map((row) => row.id)).toEqual(['new', 't0', 't1', 't2']);
    expect(tab.result.items[0].id).toBe('new');
    expect(tab.result.items).toHaveLength(26);
  });

  it('STALE reads once', async () => {
    renderHook(() => useTopicsList(10));
    await settle();
    updateQueryData(['topics', 'list'], () => STALE);
    await settle();
    expect(readPage).toHaveBeenCalledTimes(2);
  });

  it('maps the skeleton, an empty phone, an error and Try again onto status', async () => {
    readPage.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useTopicsList(10));
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(hook.result.status).toBe('error');
    readPage.mockImplementation(async () => []);
    hook.result.retry();
    expect(hook.result.status).toBe('retrying');
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', items: [], hasMore: false });
  });

  it('a failed re-read keeps the rows and stays ready', async () => {
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    readPage.mockRejectedValueOnce(new Error('disk'));
    invalidateQueries('topics');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.items).toHaveLength(10);
  });

  it('closing the screen mid-read sets nothing', async () => {
    const page = deferred<TopicListItem[]>();
    readPage.mockReturnValueOnce(page.promise);
    const hook = renderHook(() => useTopicsList(10));
    hook.unmount();
    page.resolve([item(0)]);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useTopicSummary on the query layer', () => {
  it('has the key ["topics","summary",{topicId}] and reads once on open', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    invalidateQueries(['topics', 'summary', { topicId: 'other' }]);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    invalidateQueries(['topics', 'summary', { topicId: 'topic-1' }]);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
    expect(hook.result.state).toMatchObject({ status: 'ready', examCount: 2 });
  });

  it('coming back with nothing stale reads nothing; a mark made while behind reads once on return', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    hook.blur();
    invalidateQueries('topics');
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
  });

  it('a rename shows at once from the save, and from the screen, with no read', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    const header = { title: 'Algebra 2 ñ', subjectLabel: 'Math', generalDirections: 'Choose.' };
    updateQueryData(['topics', 'summary', { topicId: 'topic-1' }], headerSavedInSummary(header, 9_000));
    await settle();
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: { title: 'Algebra 2 ñ', updatedAt: 9_000 } });
    const renders = hook.renderCount;
    hook.result.applyHeader(header);
    await settle();
    expect(hook.renderCount).toBe(renders);
    expect(getTopic).toHaveBeenCalledTimes(1);
  });

  it('STALE reads once, and a topic that is gone turns to missing', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    vi.mocked(getTopic).mockResolvedValue(null);
    updateQueryData(['topics', 'summary'], () => STALE);
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
    expect(hook.result.state).toEqual({ status: 'missing' });
  });

  it('says error when the first read fails and Try again reads again; a later failure keeps the header', async () => {
    vi.mocked(getTopic).mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    expect(hook.result.state).toEqual({ status: 'error' });
    hook.result.retry();
    expect(hook.result.state).toEqual({ status: 'loading' });
    await settle();
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: TOPIC });
    vi.mocked(getTopic).mockRejectedValueOnce(new Error('disk'));
    invalidateQueries('topics');
    await settle();
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: TOPIC });
  });

  it('closing the screen mid-read stops before the exam count and sets nothing', async () => {
    const topic = deferred<Topic | null>();
    vi.mocked(getTopic).mockReturnValueOnce(topic.promise);
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    hook.unmount();
    topic.resolve(TOPIC);
    await settle();
    expect(countExamsByTopic).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

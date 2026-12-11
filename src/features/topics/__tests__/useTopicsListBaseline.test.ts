import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7). Pins what the topics list does
 * today that must still hold once it reads through `usePagedQuery`: the page sizes, the scroll-keeping re-read
 * (offset 0, limit max(pageSize, rows held), one call), the change signal reaching a list on screen, and no
 * set after unmount. How often a refocus reads is left out on purpose: that is what Wave B changes.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/topics', () => ({ listTopicsPage: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { listTopicsPage } = await import('@/db/repositories/topics');
const { announceTopicsChanged } = await import('../topicsChangeSignal');
const { useTopicsList } = await import('../hooks/useTopicsList');

const readPage = vi.mocked(listTopicsPage);
const topic = (index: number): TopicListItem => ({ id: `t${index}`, title: `Topic ${index}`, subjectLabel: null, updatedAt: 1_000 - index, questionCount: index });
const topics = (from: number, count: number) => Array.from({ length: count }, (_, offset) => topic(from + offset));

/** Answers like the repository: the rows from `offset`, at most `limit`, out of `total`. */
function serveTopics(total: number): void {
  readPage.mockImplementation(async (_database, { limit, offset }) => topics(offset, Math.max(0, Math.min(limit, total - offset))));
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useTopicsList (baseline before the query layer)', () => {
  it('reads the first page with the page size, and has more only when a full page came back', async () => {
    serveTopics(12);
    const hook = renderHook(() => useTopicsList(10));
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenLastCalledWith(expect.anything(), { limit: 10, offset: 0 });
    expect(hook.result.status).toBe('ready');
    expect(hook.result.items).toHaveLength(10);
    expect(hook.result.hasMore).toBe(true);
  });

  it('shows the empty state for a phone with no topics: ready, no rows, nothing more', async () => {
    serveTopics(0);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', items: [], hasMore: false });
  });

  it('loadMore reads the next page from the rows held and appends it', async () => {
    serveTopics(15);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    hook.result.loadMore();
    await settle();
    expect(readPage).toHaveBeenLastCalledWith(expect.anything(), { limit: 10, offset: 10 });
    expect(hook.result.items.map((item) => item.id)).toEqual(topics(0, 15).map((item) => item.id));
    expect(hook.result.hasMore).toBe(false);
  });

  it('a second loadMore while one is out reads nothing more', async () => {
    serveTopics(30);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    const page = deferred<TopicListItem[]>();
    readPage.mockReturnValueOnce(page.promise);
    hook.result.loadMore();
    hook.result.loadMore();
    await settle();
    expect(readPage).toHaveBeenCalledTimes(2);
    page.resolve(topics(10, 10));
    await settle();
    expect(hook.result.items).toHaveLength(20);
  });

  it('a change elsewhere re-reads the list on screen in one call of every row held, so the scroll position stays', async () => {
    serveTopics(25);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    hook.result.loadMore();
    await settle();
    hook.result.loadMore();
    await settle();
    expect(hook.result.items).toHaveLength(25);
    readPage.mockClear();
    announceTopicsChanged();
    await settle();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 25, offset: 0 });
    expect(hook.result.items).toHaveLength(25);
  });

  it('a change elsewhere with fewer rows than a page held still reads a whole page', async () => {
    serveTopics(3);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    readPage.mockClear();
    serveTopics(4);
    announceTopicsChanged();
    await settle();
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 10, offset: 0 });
    expect(hook.result.items).toHaveLength(4);
  });

  it('says error when the first read fails, and Try again reads the first page afresh', async () => {
    readPage.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    expect(hook.result.status).toBe('error');
    serveTopics(2);
    hook.result.retry();
    expect(hook.result.status).toBe('retrying');
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', hasMore: false });
    expect(hook.result.items).toHaveLength(2);
  });

  it('keeps the rows on screen when a later re-read fails', async () => {
    serveTopics(4);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    readPage.mockRejectedValueOnce(new Error('disk'));
    announceTopicsChanged();
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.items).toHaveLength(4);
  });

  it('sets nothing when the screen closes while the first read is out', async () => {
    const page = deferred<TopicListItem[]>();
    readPage.mockReturnValueOnce(page.promise);
    const hook = renderHook(() => useTopicsList(10));
    hook.unmount();
    page.resolve(topics(0, 3));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('sets nothing when the screen closes while a loadMore is out', async () => {
    serveTopics(20);
    const hook = renderHook(() => useTopicsList(10));
    await settle();
    const page = deferred<TopicListItem[]>();
    readPage.mockReturnValueOnce(page.promise);
    hook.result.loadMore();
    hook.unmount();
    page.resolve(topics(10, 10));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

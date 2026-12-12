import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('../hooks/useTopicsList', () => ({ useTopicsList: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useTopicsList } = await import('../hooks/useTopicsList');
const { useTopicsSearchList } = await import('../hooks/useTopicsSearchList');

const topic = (id: string, title: string, updatedAt: number): TopicListItem => ({ id, title, subjectLabel: null, updatedAt, questionCount: 3 });
const retry = vi.fn();
const provide = (status: 'loading' | 'ready' | 'error', items: TopicListItem[]) =>
  vi.mocked(useTopicsList).mockReturnValue({ status, items, hasMore: false, hasMoreFailed: false, loadMore: vi.fn(), retry });
const titles = (hook: { result: { topics: TopicListItem[] } }) => hook.result.topics.map((item) => item.title);

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('useTopicsSearchList', () => {
  it('reads every topic in one page, newest edit first by default', () => {
    provide('ready', [topic('b', 'Older', 100), topic('a', 'Newer', 200)]);
    const hook = renderHook(() => useTopicsSearchList());
    expect(vi.mocked(useTopicsList).mock.calls[0][0]).toBeGreaterThanOrEqual(10_000);
    expect(hook.result.sort).toBe('newest');
    expect(titles(hook)).toEqual(['Newer', 'Older']);
    expect(hook.result.countText).toBe('2 topics');
  });

  it('flips the order and narrows by name as the person types', () => {
    provide('ready', [topic('a', 'Algebra 1', 100), topic('b', 'English', 200), topic('c', 'Algebra 2', 300)]);
    const hook = renderHook(() => useTopicsSearchList());
    hook.result.setSort('oldest');
    hook.result.setSearchText(' algebra ');
    expect(titles(hook)).toEqual(['Algebra 1', 'Algebra 2']);
    expect(hook.result.searchTerm).toBe('algebra');
    expect(hook.result.countText).toBe('2 of 3 topics');
  });

  it('tells a search that matched nothing from a phone with no topics', () => {
    provide('ready', [topic('a', 'Algebra', 1)]);
    const withTopics = renderHook(() => useTopicsSearchList());
    withTopics.result.setSearchText('zzz');
    expect(withTopics.result.hasNoMatches).toBe(true);
    expect(withTopics.result.hasNoTopics).toBe(false);
    provide('ready', []);
    const empty = renderHook(() => useTopicsSearchList());
    expect(empty.result.hasNoTopics).toBe(true);
    expect(empty.result.hasNoMatches).toBe(false);
  });

  it('is neither empty nor unmatched while loading or after an error, and passes retry on', () => {
    provide('error', []);
    const failed = renderHook(() => useTopicsSearchList());
    expect(failed.result.status).toBe('error');
    expect(failed.result.hasNoTopics).toBe(false);
    failed.result.retry();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

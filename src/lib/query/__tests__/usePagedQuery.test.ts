import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STALE, type FeedData } from '../queryKeys';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { usePagedQuery, invalidateQueries, updateQueryData } = await import('..');

const ALL = Array.from({ length: 25 }, (_, index) => index + 1);

type Request = { offset: number; limit: number; signal: AbortSignal };
/** A table of 25 rows read with LIMIT/OFFSET, like a repository. */
function tableRead() {
  return vi.fn(async ({ offset, limit }: Request) => ({ items: ALL.slice(offset, offset + limit), hasMore: offset + limit < ALL.length }));
}
const mount = (fetchPage: ReturnType<typeof tableRead>, search = '') =>
  renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list', { search }], pageSize: 10, fetchPage }));

afterEach(() => cleanupHooks());
beforeEach(() => vi.spyOn(console, 'log').mockImplementation(() => undefined));

describe('usePagedQuery', () => {
  it('reads the first pageSize rows on mount, then pageSize more from the offset held', async () => {
    const fetchPage = tableRead();
    const hook = mount(fetchPage);
    expect(hook.result.loading).toBe(true);
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 10 }));
    expect(hook.result.rows).toHaveLength(10);
    expect(hook.result.hasMore).toBe(true);
    hook.result.loadMore();
    hook.result.loadMore();
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 10, limit: 10 }));
    expect(hook.result.rows).toHaveLength(20);
    hook.result.loadMore();
    await settle();
    expect(hook.result.rows).toHaveLength(25);
    expect(hook.result.exhausted).toBe(true);
    hook.result.loadMore();
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('L5: a re-read reads offset 0 and limit max(pageSize, rows held) in one call', async () => {
    const fetchPage = tableRead();
    const hook = mount(fetchPage);
    await settle();
    hook.result.loadMore();
    await settle();
    expect(hook.result.rows).toHaveLength(20);
    invalidateQueries('topics');
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 20 }));
    expect(hook.result.rows).toHaveLength(20);
    hook.result.refetch();
    await settle();
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 20 }));
  });

  it('a different key (a search) starts again from pageSize', async () => {
    const fetchPage = tableRead();
    let search = '';
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list', { search }], pageSize: 10, fetchPage }));
    await settle();
    hook.result.loadMore();
    await settle();
    search = 'bio';
    hook.rerender();
    await settle();
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 10 }));
    expect(hook.result.rows).toHaveLength(10);
  });

  it('L5: a loadMore that was out when a re-read began is dropped', async () => {
    const more = deferred<{ items: number[]; hasMore: boolean }>();
    const fetchPage = vi.fn(async (request: Request) => {
      if (request.offset === 10) return more.promise;
      return { items: ALL.slice(0, request.limit), hasMore: true };
    });
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 10, fetchPage }));
    await settle();
    hook.result.loadMore();
    const moreSignal = fetchPage.mock.calls[1][0].signal;
    expect(hook.result.loadingMore).toBe(true);
    invalidateQueries('topics');
    expect(moreSignal.aborted).toBe(true);
    expect(hook.result.loadingMore).toBe(false);
    more.resolve({ items: ALL.slice(10, 20), hasMore: true });
    await settle();
    expect(hook.result.rows).toHaveLength(10);
  });

  it('a screen behind waits for focus, then reads once', async () => {
    const fetchPage = tableRead();
    const hook = mount(fetchPage);
    await settle();
    hook.blur();
    invalidateQueries('topics');
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('updates in place with 0 reads, and STALE reads again', async () => {
    const fetchPage = tableRead();
    const hook = mount(fetchPage);
    await settle();
    updateQueryData<FeedData<number>>(['topics', 'list'], (feed) => ({ ...feed, rows: [0, ...feed.rows] }));
    expect(hook.result.rows).toHaveLength(11);
    expect(hook.result.rows[0]).toBe(0);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    updateQueryData<FeedData<number>>('topics', () => STALE);
    await settle();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('aborts the read and sets nothing after unmount', async () => {
    const fetchPage = vi.fn((_request: Request) => deferred<{ items: number[]; hasMore: boolean }>().promise);
    const hook = renderHook(() => usePagedQuery<number>({ queryKey: ['topics', 'list'], pageSize: 10, fetchPage }));
    const { signal } = fetchPage.mock.calls[0][0];
    hook.unmount();
    expect(signal.aborted).toBe(true);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

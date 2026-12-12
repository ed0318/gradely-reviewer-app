import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { useLocalQuery } = await import('../useLocalQuery');
const { updateQueryDataThenRereadAfter } = await import('../queryInvalidation');

afterEach(() => cleanupHooks());

const KEY = ['settings', 'thing'] as const;

describe('updateQueryDataThenRereadAfter', () => {
  it('shows the update at once when the query holds data, and reads nothing', async () => {
    const read = vi.fn(async () => 'old');
    const hook = renderHook(() => useLocalQuery({ queryKey: KEY, queryFn: read }));
    await settle();
    const write = deferred<void>();
    updateQueryDataThenRereadAfter<string>(KEY, () => 'new', write.promise);
    await settle();
    expect(hook.result.data).toBe('new');
    write.resolve();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('refused mid-read: reads again only after the write has settled', async () => {
    const first = deferred<string>();
    const read = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue('written');
    const hook = renderHook(() => useLocalQuery({ queryKey: KEY, queryFn: read }));
    const write = deferred<void>();
    updateQueryDataThenRereadAfter<string>(KEY, () => 'new', write.promise);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    write.resolve();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    first.resolve('old');
    await settle();
    expect(hook.result.data).toBe('written');
  });

  it('refused mid-read: a write that fails still ends in a read', async () => {
    const first = deferred<string>();
    const read = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue('as saved');
    renderHook(() => useLocalQuery({ queryKey: KEY, queryFn: read }));
    const write = deferred<void>();
    updateQueryDataThenRereadAfter<string>(KEY, () => 'new', write.promise);
    write.reject(new Error('disk'));
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });
});

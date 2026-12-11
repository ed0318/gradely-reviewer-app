import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError, OfflineError, RequestCancelledError } = await import('@/api/errors');
const { reportServerAnswered, reportServerUnreachable } = await import('@/api/connectivity');
const { useServerQuery, invalidateQueries } = await import('..');

type Read = (signal: AbortSignal) => Promise<string>;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  reportServerAnswered();
});

describe('L7 useServerQuery', () => {
  it('offline keeps what is held, sets isOffline and no error, and a good read clears it', async () => {
    const read = vi.fn<Read>().mockResolvedValueOnce('first').mockRejectedValueOnce(new OfflineError()).mockResolvedValue('again');
    const hook = renderHook(() => useServerQuery({ queryKey: ['points', 'history', { page: 1 }], queryFn: read }));
    await settle();
    hook.result.refetch();
    await settle();
    expect(hook.result).toMatchObject({ data: 'first', isOffline: true, error: null, lastFailure: 'offline', isLoading: false });
    hook.result.refetch();
    await settle();
    expect(hook.result).toMatchObject({ data: 'again', isOffline: false, lastFailure: null });
  });

  it('offline with nothing held uses the kept copy, and shows offline with no data when there is none', async () => {
    const read = vi.fn<Read>().mockRejectedValue(new OfflineError('timeout'));
    const kept = renderHook(() => useServerQuery({ queryKey: ['points', 'products'], queryFn: read, keptCopy: () => 'kept' }));
    const bare = renderHook(() => useServerQuery({ queryKey: ['points', 'balance'], queryFn: read }));
    await settle();
    expect(kept.result).toMatchObject({ data: 'kept', isOffline: true, error: null });
    expect(bare.result).toMatchObject({ data: undefined, isOffline: true, error: null, isLoading: false });
  });

  it('a cancelled read does nothing; the server\'s refusal sets error and keeps held data', async () => {
    const read = vi.fn<Read>().mockResolvedValueOnce('held').mockRejectedValueOnce(new RequestCancelledError()).mockRejectedValueOnce(new ApiError(500, 'server_error', 'Down'));
    const answers = vi.fn();
    const hook = renderHook(() => useServerQuery({ queryKey: ['points', 'history'], queryFn: read, onAnswer: answers }));
    await settle();
    hook.result.refetch();
    await settle();
    expect(hook.result).toMatchObject({ data: 'held', error: null, lastFailure: null, isFetching: false });
    expect(answers).toHaveBeenCalledTimes(1);
    hook.result.refetch();
    await settle();
    expect(hook.result).toMatchObject({ data: 'held', error: 'Down', lastFailure: 'error', isOffline: false });
    expect(answers).toHaveBeenLastCalledWith(false);
  });

  it('the query layer holds no timers and no polling', () => {
    const dir = fileURLToPath(new URL('..', import.meta.url));
    const files = readdirSync(dir).filter((name) => name.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(8);
    for (const file of files) expect(readFileSync(`${dir}/${file}`, 'utf8'), file).not.toMatch(/setTimeout|setInterval/);
  });
});

describe('L8 reconnect', () => {
  async function mountOffline(queryKey: readonly [string, ...unknown[]] = ['points', 'balance']) {
    const read = vi.fn<Read>().mockRejectedValueOnce(new OfflineError()).mockResolvedValue('back');
    const hook = renderHook(() => useServerQuery({ queryKey, queryFn: read }));
    await settle();
    expect(hook.result.isOffline).toBe(true);
    reportServerUnreachable();
    return { read, hook };
  }

  it('the first answered request after an unreachable one re-reads an on-screen offline query once; a second answer reads nothing', async () => {
    const { read, hook } = await mountOffline();
    reportServerAnswered();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result).toMatchObject({ data: 'back', isOffline: false });
    reportServerUnreachable();
    reportServerAnswered();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    reportServerAnswered();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('a screen behind re-reads once when it comes to the front', async () => {
    const { read, hook } = await mountOffline();
    hook.blur();
    reportServerAnswered();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result.isOffline).toBe(false);
  });

  it('skips a query with a read out and a query whose last read was good', async () => {
    const out = deferred<string>();
    const read = vi.fn<Read>().mockRejectedValueOnce(new OfflineError()).mockReturnValueOnce(out.promise);
    const hook = renderHook(() => useServerQuery({ queryKey: ['points', 'balance'], queryFn: read }));
    await settle();
    hook.result.refetch();
    expect(read).toHaveBeenCalledTimes(2);
    reportServerUnreachable();
    reportServerAnswered();
    expect(read).toHaveBeenCalledTimes(2);
    out.resolve('ok');
    await settle();

    const good = vi.fn<Read>().mockResolvedValue('fine');
    renderHook(() => useServerQuery({ queryKey: ['points', 'products'], queryFn: good }));
    await settle();
    reportServerUnreachable();
    reportServerAnswered();
    await settle();
    expect(good).toHaveBeenCalledTimes(1);
  });

  it('repeated offline failures never loop: the next read waits for the next reconnect', async () => {
    const read = vi.fn<Read>().mockRejectedValue(new OfflineError());
    renderHook(() => useServerQuery({ queryKey: ['points', 'history'], queryFn: read }));
    await settle();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    reportServerUnreachable();
    reportServerAnswered();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('an invalidation still works as usual while offline-failed', async () => {
    const { read } = await mountOffline(['points', 'history']);
    invalidateQueries('points');
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });
});

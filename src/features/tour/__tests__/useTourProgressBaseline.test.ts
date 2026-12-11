import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalDataSummary } from '@/db/repositories/localData';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7). The running tour's Done ticks
 * read the phone's counts again each time the tour step or the screen moves on, so a topic, question or exam
 * made on another screen ticks its step. Under `['local','summary']` with the `never` focus rule, something
 * must still mark it stale after those saves (no B1/B2 row lists `local` today: see the QA plan's gaps).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/localData', () => ({ summarizeLocalData: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { summarizeLocalData } = await import('@/db/repositories/localData');
const { useTourProgress } = await import('../hooks/useTourProgress');

const EMPTY: LocalDataSummary = { topicCount: 0, questionCount: 0, examCount: 0 };
const read = vi.mocked(summarizeLocalData);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useTourProgress (baseline before the query layer)', () => {
  it('is null until read, then the counts', async () => {
    read.mockResolvedValue(EMPTY);
    const hook = renderHook(() => useTourProgress('running', '/'));
    expect(hook.result).toBeNull();
    await settle();
    expect(hook.result).toEqual(EMPTY);
  });

  it('a topic made on another screen ticks its step once the screen moves on', async () => {
    read.mockResolvedValue(EMPTY);
    let pathname = '/topics';
    const hook = renderHook(() => useTourProgress('running', pathname));
    await settle();
    read.mockResolvedValue({ ...EMPTY, topicCount: 1 });
    pathname = '/topic/t1';
    hook.rerender();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result).toMatchObject({ topicCount: 1 });
  });

  it('a render with the same step and screen reads nothing', async () => {
    read.mockResolvedValue(EMPTY);
    const hook = renderHook(() => useTourProgress('running', '/'));
    await settle();
    hook.rerender();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('a failed read leaves the ticks off', async () => {
    read.mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useTourProgress('running', '/'));
    await settle();
    expect(hook.result).toBeNull();
  });

  it('sets nothing when the tour closes while the read is out', async () => {
    const pending = deferred<LocalDataSummary>();
    read.mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useTourProgress('running', '/'));
    hook.unmount();
    pending.resolve(EMPTY);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

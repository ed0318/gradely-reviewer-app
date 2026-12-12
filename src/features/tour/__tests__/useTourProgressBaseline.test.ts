import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalDataSummary } from '@/db/repositories/localData';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7), kept green by T5. The running tour's
 * Done ticks read the phone's counts again each time the tour step or the screen moves on. The saves that tick a
 * step without moving it mark `['local','summary']` stale: see `useTourProgressQuery.test.ts`.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
/** The root-layout overlay has no navigation focus: asking for it throws, as it would there. */
vi.mock('expo-router', () => ({
  useIsFocused: () => {
    throw new Error("Couldn't find a navigation object.");
  },
}));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/features/study/queries', () => ({ readStudySettingsView: vi.fn(async () => ({ status: 'ready', settings: { examDate: null, dailyGoal: null } })) }));
vi.mock('@/db/repositories/localData', () => ({ summarizeLocalData: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { summarizeLocalData } = await import('@/db/repositories/localData');
const { useTourProgress } = await import('../hooks/useTourProgress');

const EMPTY: LocalDataSummary = { topicCount: 0, questionCount: 0, examCount: 0 };
const NO_GOAL = { hasStudyGoal: false };
const read = vi.mocked(summarizeLocalData);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useTourProgress (the reads the tour had before the query layer, kept)', () => {
  it('is null until read, then the counts', async () => {
    read.mockResolvedValue(EMPTY);
    const hook = renderHook(() => useTourProgress('running', '/'));
    expect(hook.result).toBeNull();
    await settle();
    expect(hook.result).toEqual({ ...EMPTY, ...NO_GOAL });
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

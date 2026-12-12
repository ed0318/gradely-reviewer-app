import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalDataSummary } from '@/db/repositories/localData';

/**
 * Spec B3 and G1 (docs/specs/reviewer-query-layer.md): the tour's Done ticks are the query
 * `['local', 'summary', { mode, pathname }]`. The overlay lives in the root layout, outside every route screen,
 * so it must never ask for navigation focus; asking would throw there.
 */

const focus = vi.hoisted(() => ({ asked: 0 }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => ({
  useIsFocused: () => {
    focus.asked += 1;
    throw new Error("Couldn't find a navigation object.");
  },
}));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/features/study/queries', () => ({ readStudySettingsView: vi.fn(async () => ({ status: 'ready', settings: { examDate: null, dailyGoal: null } })) }));
vi.mock('@/db/repositories/localData', () => ({ summarizeLocalData: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { summarizeLocalData } = await import('@/db/repositories/localData');
const { invalidateQueries, invalidateQueriesExcept } = await import('@/lib/query');
const { useTourProgress } = await import('../hooks/useTourProgress');
const { tourProgressKey } = await import('../queries');

const EMPTY: LocalDataSummary = { topicCount: 0, questionCount: 0, examCount: 0 };
const NO_GOAL = { hasStudyGoal: false };
const read = vi.mocked(summarizeLocalData);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  focus.asked = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  read.mockResolvedValue(EMPTY);
});

describe('the key', () => {
  it('holds the tour mode and the route, under the local root', () => {
    expect(tourProgressKey('running', '/topics')).toEqual(['local', 'summary', { mode: 'running', pathname: '/topics' }]);
  });

  it('each step and each route is its own read; the same ones read once', async () => {
    let mode = 'card';
    let pathname = '/';
    const hook = renderHook(() => useTourProgress(mode, pathname));
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    mode = 'spotlight';
    hook.rerender();
    await settle();
    pathname = '/topics';
    hook.rerender();
    await settle();
    hook.rerender();
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
  });
});

describe('no navigation focus (the overlay is in the root layout)', () => {
  it('reads and re-reads without ever calling useIsFocused', async () => {
    const hook = renderHook(() => useTourProgress('card', '/'));
    await settle();
    invalidateQueries('local');
    await settle();
    expect(hook.result).toEqual({ ...EMPTY, ...NO_GOAL });
    expect(read).toHaveBeenCalledTimes(2);
    expect(focus.asked).toBe(0);
  });

  it('no file the tour overlay draws asks for focus, apart from TourTarget, which wraps targets inside screens', () => {
    const tourFolder = join(__dirname, '..');
    const sources = [
      'TourHost.tsx',
      'RunningTour.tsx',
      ...readdirSync(join(tourFolder, 'hooks')).map((name) => join('hooks', name)),
      ...readdirSync(join(tourFolder, 'components')).map((name) => join('components', name)),
    ];
    const code = (name: string) => readFileSync(join(tourFolder, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const name of sources) expect(code(name), name).not.toMatch(/useIsFocused|useFocusEffect|TourTarget/);
  });
});

describe('a save that leaves the step where it is marks the ticks stale (G1)', () => {
  it('re-reads once on screen, and the step ticks', async () => {
    const hook = renderHook(() => useTourProgress('card', '/topics'));
    await settle();
    read.mockResolvedValue({ ...EMPTY, topicCount: 1 });
    invalidateQueriesExcept([['topics', 'list']], [['local', 'summary'], ['topics', 'examChoice']]);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result).toMatchObject({ topicCount: 1 });
  });

  it('a restore (every query) re-reads it too, and a save elsewhere does not', async () => {
    renderHook(() => useTourProgress('card', '/'));
    await settle();
    invalidateQueries('study');
    invalidateQueries('exams');
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    invalidateQueries();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('failures and unmount', () => {
  it('a failed read leaves the ticks off, and keeps the old ones when a later read fails', async () => {
    read.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useTourProgress('card', '/'));
    await settle();
    expect(hook.result).toBeNull();
    invalidateQueries('local');
    await settle();
    expect(hook.result).toEqual({ ...EMPTY, ...NO_GOAL });
    read.mockRejectedValueOnce(new Error('disk'));
    invalidateQueries('local');
    await settle();
    expect(hook.result).toEqual({ ...EMPTY, ...NO_GOAL });
  });

  it('sets nothing when the tour closes while the read is out', async () => {
    const pending = deferred<LocalDataSummary>();
    read.mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useTourProgress('card', '/'));
    hook.unmount();
    pending.resolve(EMPTY);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('queries.ts imports no api module (Wave B reads the phone only)', () => {
    expect(readFileSync(join(__dirname, '..', 'queries.ts'), 'utf8')).not.toMatch(/from '@\/api/);
  });
});

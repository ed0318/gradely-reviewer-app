import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptContent } from '../weakSpots';
import { ALL_TOPICS, type IndexedAttempt } from '../weakSpotsTopicFilter';
import { buildContent } from './weakSpotsFixtures';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../actions', () => ({ loadWeakSpotsIndex: vi.fn(), loadWeakSpotsContent: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { loadWeakSpotsContent, loadWeakSpotsIndex } = await import('../actions');
const { invalidateQueries } = await import('@/lib/query');
const { useWeakSpots } = await import('../hooks/useWeakSpots');

const loadContent = vi.mocked(loadWeakSpotsContent);
const loadIndex = vi.mocked(loadWeakSpotsIndex);

const wrong = [{ text: 'Q', outcome: 'wrong' as const }];
const ALGEBRA = buildContent({ id: 'a', topicId: 't1', topicTitle: 'Algebra', finishedAt: 3, items: wrong });
const GEOMETRY = buildContent({ id: 'b', topicId: 't2', topicTitle: 'Geometry', finishedAt: 2, items: wrong });
const GEOMETRY_TWO = buildContent({ id: 'c', topicId: 't2', topicTitle: 'Geometry', finishedAt: 1, items: [...wrong, ...wrong] });
const ALL: AttemptContent[] = [ALGEBRA, GEOMETRY, GEOMETRY_TWO];
const INDEX: IndexedAttempt[] = ALL.map(({ attempt, topicTitle }) => ({ attempt, topicTitle }));

/** The content read answers with the attempts of the window it was handed. */
const answerFromWindow = () =>
  loadContent.mockImplementation(async (window) => ALL.filter((content) => window.some((entry) => entry.attempt.id === content.attempt.id)));

const onChoiceGone = vi.fn();

function renderWeakSpots(startAt: string = ALL_TOPICS) {
  const chosen = { choice: startAt };
  const hook = renderHook(() => useWeakSpots(chosen.choice, onChoiceGone));
  const choose = async (next: string) => {
    chosen.choice = next;
    hook.rerender();
    await settle();
  };
  return { hook, choose };
}
const onOptionsNeverShown = (result: ReturnType<typeof useWeakSpots>) => result.status === 'loading' && result.options === null;
const attemptCountOf = (result: ReturnType<typeof useWeakSpots>) => (result.status === 'ready' ? result.weakSpots.attemptCount : null);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  loadIndex.mockResolvedValue(INDEX);
  answerFromWindow();
});

describe('useWeakSpots', () => {
  it('reads the index, then the content of All topics, and offers the menu options', async () => {
    const { hook } = renderWeakSpots();
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).toBeNull();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
    expect(loadContent).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ status: 'ready', weakSpots: { attemptCount: 3, missedItemCount: 4 } });
    expect(hook.result.options?.topics.map((topic) => topic.topicId)).toEqual(['t1', 't2']);
  });

  it('reads the content of a chosen topic from the start', async () => {
    const { hook } = renderWeakSpots('t2');
    await settle();
    expect(attemptCountOf(hook.result)).toBe(2);
  });

  it('re-reads no index when the choice changes, and keeps the options', async () => {
    const { hook, choose } = renderWeakSpots();
    await settle();
    const options = hook.result.options;
    await choose('t2');
    expect(loadIndex).toHaveBeenCalledTimes(1);
    expect(attemptCountOf(hook.result)).toBe(2);
    expect(hook.result.options).toBe(options);
  });

  it('shows loading, never the old topic numbers, while a changed choice reads', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const held = deferred<AttemptContent[]>();
    loadContent.mockReturnValueOnce(held.promise);
    await choose('t1');
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).not.toBeNull();
    held.resolve([ALGEBRA]);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('shows only the newest choice when another is chosen while one is still loading', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const heldA = deferred<AttemptContent[]>();
    loadContent.mockReturnValueOnce(heldA.promise);
    await choose('t1');
    const signalOfA = loadContent.mock.calls[1][1];
    await choose(ALL_TOPICS);
    expect(signalOfA.aborted).toBe(true);
    heldA.resolve([ALGEBRA]);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('reads each attempt once while the index stands, however often the choice changes back and forth', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    await choose('t1');
    await choose(ALL_TOPICS);
    await choose('t2');
    await choose('t1');
    expect(loadContent.mock.calls.map(([window]) => window.map((entry) => entry.attempt.id))).toEqual([['b', 'c'], ['a']]);
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('starts the cache afresh with every new index: a change elsewhere, a return to the tab after one, and Try again', async () => {
    const { hook } = renderWeakSpots('t2');
    await settle();
    const idsOfCalls = () => loadContent.mock.calls.map(([window]) => window.length);
    invalidateQueries('progress');
    await settle();
    hook.blur();
    invalidateQueries('progress');
    hook.focus();
    await settle();
    hook.result.retry();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(4);
    expect(idsOfCalls()).toEqual([2, 2, 2, 2]);
  });

  it('never shows content cached from an older index when the attempts have changed', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    const changed = buildContent({ id: 'a', topicId: 't1', topicTitle: 'Algebra', finishedAt: 3, items: [...wrong, ...wrong, ...wrong] });
    loadContent.mockResolvedValueOnce([changed, GEOMETRY, GEOMETRY_TWO]);
    invalidateQueries('progress');
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', weakSpots: { missedItemCount: 6 } });
  });

  it('says error with the options kept when the content of a changed choice fails, so All topics stays reachable', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    loadContent.mockRejectedValueOnce(new Error('disk'));
    await choose('t1');
    expect(hook.result.status).toBe('error');
    expect(hook.result.options).not.toBeNull();

    answerFromWindow();
    hook.result.retry();
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('keeps the options on screen while Try again reads', async () => {
    loadContent.mockRejectedValueOnce(new Error('disk'));
    const { hook } = renderWeakSpots();
    await settle();
    expect(hook.result.status).toBe('error');
    const options = hook.result.options;
    expect(options).not.toBeNull();

    const held = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(held.promise);
    hook.result.retry();
    await settle();
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).toBe(options);
    held.resolve(INDEX);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('keeps the numbers on screen while the same choice is read again, then updates them', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    const held = deferred<AttemptContent[]>();
    loadContent.mockReturnValueOnce(held.promise);
    invalidateQueries('progress');
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(2);
    expect(attemptCountOf(hook.result)).toBe(3);
    held.resolve([ALGEBRA]);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('reads nothing when the tab comes back into view with nothing marked stale', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
    expect(loadContent).toHaveBeenCalledTimes(1);
  });

  it('keeps a read going when the tab is left and shows its answer, since nothing is read again on return', async () => {
    const held = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    const signal = loadIndex.mock.calls[0][0];
    hook.blur();
    expect(signal.aborted).toBe(false);
    held.resolve(INDEX);
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.options).not.toBeNull();
    hook.focus();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
  });

  it('aborts the read in flight on unmount, and sets nothing from it', async () => {
    const held = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    const signal = loadIndex.mock.calls[0][0];
    hook.unmount();
    expect(signal.aborted).toBe(true);
    held.resolve(INDEX);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(onOptionsNeverShown(hook.result)).toBe(true);
  });

  it('sets nothing after unmount', async () => {
    const held = deferred<AttemptContent[]>();
    loadContent.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    await settle();
    hook.unmount();
    expect(loadContent.mock.calls[0][1].aborted).toBe(true);
    held.resolve(ALL);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('says error when the first read fails, and Try again reads again with the same choice', async () => {
    loadIndex.mockRejectedValueOnce(new Error('disk'));
    const { hook } = renderWeakSpots('t2');
    await settle();
    expect(hook.result.status).toBe('error');
    expect(hook.result.options).toBeNull();

    hook.result.retry();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(2);
    expect(attemptCountOf(hook.result)).toBe(2);
  });

  it('keeps what is on screen when a later read of the same choice fails', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    loadIndex.mockRejectedValueOnce(new Error('disk'));
    invalidateQueries('progress');
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('reads no content for a choice whose topic is gone, and says so with the fresh options', async () => {
    const { hook } = renderWeakSpots('t9');
    await settle();
    expect(loadContent).not.toHaveBeenCalled();
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).not.toBeNull();
    expect(onChoiceGone).toHaveBeenCalledTimes(1);
    expect(onChoiceGone).toHaveBeenCalledWith(hook.result.options);
  });

  it('does not say a choice is gone while it is in the menu', async () => {
    renderWeakSpots('t2');
    await settle();
    expect(onChoiceGone).not.toHaveBeenCalled();
  });

  it('does not read while the screen is behind another: an invalidation waits, and the tab reads exactly once on return', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    hook.blur();
    loadIndex.mockClear();
    invalidateQueries('progress');
    invalidateQueries(['progress', 'weakSpots']);
    await settle();
    expect(loadIndex).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
  });

  it('uses the key under progress that holds the choice', async () => {
    renderWeakSpots('t2');
    await settle();
    loadIndex.mockClear();
    invalidateQueries(['progress', 'weakSpots', { choice: 't2' }]);
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
    invalidateQueries(['progress', 'weakSpots', { choice: 't1' }]);
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
  });

  it('reads once on open, and an invalidation of the other roots reads nothing', async () => {
    renderWeakSpots();
    await settle();
    invalidateQueries('study', 'topics');
    await settle();
    expect(loadIndex).toHaveBeenCalledTimes(1);
  });

  it('reads a fresh index, not the old one, when the choice changes before an invalidated index has landed', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const held = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(held.promise);
    invalidateQueries('progress');
    await choose('t1');
    expect(loadIndex).toHaveBeenCalledTimes(3);
    held.resolve(INDEX);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('imports no api module (Wave B reads the phone only)', () => {
    const source = readFileSync(new URL('../queries.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from '@\/api/);
  });
});

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsJudgedItem, WeakSpotsTopicMenu, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import type { AttemptContent } from '../weakSpots';
import { ALL_TOPICS } from '../weakSpotsTopicFilter';
import { buildContent } from './weakSpotsFixtures';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../actions', () => ({ loadWeakSpotsMenu: vi.fn(), loadWeakSpotsWindow: vi.fn(), loadWeakSpotsItems: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { loadWeakSpotsItems, loadWeakSpotsMenu, loadWeakSpotsWindow } = await import('../actions');
const { invalidateQueries } = await import('@/lib/query');
const { useWeakSpots } = await import('../hooks/useWeakSpots');

const loadItems = vi.mocked(loadWeakSpotsItems);
const loadMenu = vi.mocked(loadWeakSpotsMenu);
const loadWindow = vi.mocked(loadWeakSpotsWindow);

const wrong = [{ text: 'Q', outcome: 'wrong' as const }];
const ALGEBRA = buildContent({ id: 'a', topicId: 't1', topicTitle: 'Algebra', finishedAt: 3, items: wrong });
const GEOMETRY = buildContent({ id: 'b', topicId: 't2', topicTitle: 'Geometry', finishedAt: 2, items: wrong });
const GEOMETRY_TWO = buildContent({ id: 'c', topicId: 't2', topicTitle: 'Geometry', finishedAt: 1, items: [...wrong, ...wrong] });
const ALL: AttemptContent[] = [ALGEBRA, GEOMETRY, GEOMETRY_TWO];
const MENU: WeakSpotsTopicMenu = {
  allCount: 3,
  topics: [
    { topicId: 't1', title: 'Algebra', attemptCount: 1, newestFinishedAt: 3 },
    { topicId: 't2', title: 'Geometry', attemptCount: 2, newestFinishedAt: 2 },
  ],
};

/** The window read answers with the attempts of the topic it was asked for (null is every topic). */
const answerWindow = () => loadWindow.mockImplementation(async (topicId) => ALL.filter((content) => topicId === null || content.attempt.topicId === topicId).map((content) => content.attempt));
/** The items read answers with the items of the attempts it was handed. */
const answerItems = () => loadItems.mockImplementation(async (ids) => ALL.filter((content) => ids.includes(content.attempt.id)).flatMap((content) => content.items));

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
const idsOfItemReads = () => loadItems.mock.calls.map(([ids]) => [...ids]);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  loadMenu.mockResolvedValue(MENU);
  answerWindow();
  answerItems();
});

describe('useWeakSpots', () => {
  it('reads the menu, the window of All topics and its items, one query each, and offers the menu options', async () => {
    const { hook } = renderWeakSpots();
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).toBeNull();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
    expect(loadWindow).toHaveBeenCalledTimes(1);
    expect(loadWindow).toHaveBeenCalledWith(null);
    expect(loadItems).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ status: 'ready', weakSpots: { attemptCount: 3, missedItemCount: 4 } });
    expect(hook.result.options?.topics.map((topic) => topic.topicId)).toEqual(['t1', 't2']);
  });

  it('reads the window of a chosen topic from the start', async () => {
    const { hook } = renderWeakSpots('t2');
    await settle();
    expect(loadWindow).toHaveBeenCalledWith('t2');
    expect(attemptCountOf(hook.result)).toBe(2);
  });

  it('re-reads no menu when the choice changes, only the window, and keeps the options', async () => {
    const { hook, choose } = renderWeakSpots();
    await settle();
    const options = hook.result.options;
    await choose('t2');
    expect(loadMenu).toHaveBeenCalledTimes(1);
    expect(loadWindow).toHaveBeenCalledTimes(2);
    expect(attemptCountOf(hook.result)).toBe(2);
    expect(hook.result.options).toBe(options);
  });

  it('shows loading, never the old topic numbers, while a changed choice reads', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const held = deferred<WeakSpotsWindowAttempt[]>();
    loadWindow.mockReturnValueOnce(held.promise);
    await choose('t1');
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).not.toBeNull();
    held.resolve([ALGEBRA.attempt]);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('shows only the newest choice when another is chosen while one is still loading', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const heldA = deferred<WeakSpotsWindowAttempt[]>();
    loadWindow.mockReturnValueOnce(heldA.promise);
    await choose('t1');
    await choose(ALL_TOPICS);
    heldA.resolve([ALGEBRA.attempt]);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('reads each attempt\'s items once while the menu stands, however often the choice changes back and forth', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    await choose('t1');
    await choose(ALL_TOPICS);
    await choose('t2');
    await choose('t1');
    expect(idsOfItemReads()).toEqual([['b', 'c'], ['a']]);
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('starts the cache afresh with every new menu: a change elsewhere, a return to the tab after one, and Try again', async () => {
    const { hook } = renderWeakSpots('t2');
    await settle();
    invalidateQueries('progress');
    await settle();
    hook.blur();
    invalidateQueries('progress');
    hook.focus();
    await settle();
    hook.result.retry();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(4);
    expect(idsOfItemReads().map((ids) => ids.length)).toEqual([2, 2, 2, 2]);
  });

  it('never shows items cached from an older menu when the attempts have changed', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    const changed = buildContent({ id: 'a', topicId: 't1', topicTitle: 'Algebra', finishedAt: 3, items: [...wrong, ...wrong, ...wrong] });
    loadItems.mockResolvedValueOnce([...changed.items, ...GEOMETRY.items, ...GEOMETRY_TWO.items]);
    invalidateQueries('progress');
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', weakSpots: { missedItemCount: 6 } });
  });

  it('says error with the options kept when the window of a changed choice fails, so All topics stays reachable', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    loadWindow.mockRejectedValueOnce(new Error('disk'));
    await choose('t1');
    expect(hook.result.status).toBe('error');
    expect(hook.result.options).not.toBeNull();

    hook.result.retry();
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('keeps the options on screen while Try again reads', async () => {
    loadItems.mockRejectedValueOnce(new Error('disk'));
    const { hook } = renderWeakSpots();
    await settle();
    expect(hook.result.status).toBe('error');
    const options = hook.result.options;
    expect(options).not.toBeNull();

    const held = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(held.promise);
    hook.result.retry();
    await settle();
    expect(hook.result.status).toBe('loading');
    expect(hook.result.options).toBe(options);
    held.resolve(MENU);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('keeps the numbers on screen while the same choice is read again, then updates them', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    const held = deferred<WeakSpotsJudgedItem[]>();
    loadWindow.mockResolvedValueOnce([ALGEBRA.attempt]);
    loadItems.mockReturnValueOnce(held.promise);
    invalidateQueries('progress');
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(2);
    expect(attemptCountOf(hook.result)).toBe(3);
    held.resolve(ALGEBRA.items);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('reads nothing when the tab comes back into view with nothing marked stale', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
    expect(loadWindow).toHaveBeenCalledTimes(1);
    expect(loadItems).toHaveBeenCalledTimes(1);
  });

  it('keeps a read going when the tab is left and shows its answer, since nothing is read again on return', async () => {
    const held = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    hook.blur();
    held.resolve(MENU);
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.options).not.toBeNull();
    hook.focus();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
  });

  it('sets nothing from a menu read that lands after unmount, and reads nothing more', async () => {
    const held = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    hook.unmount();
    held.resolve(MENU);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(onOptionsNeverShown(hook.result)).toBe(true);
    expect(loadWindow).not.toHaveBeenCalled();
  });

  it('sets nothing after unmount when the items land late', async () => {
    const held = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(held.promise);
    const { hook } = renderWeakSpots();
    await settle();
    hook.unmount();
    held.resolve(ALL.flatMap((content) => content.items));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('says error when the first read fails, and Try again reads again with the same choice', async () => {
    loadMenu.mockRejectedValueOnce(new Error('disk'));
    const { hook } = renderWeakSpots('t2');
    await settle();
    expect(hook.result.status).toBe('error');
    expect(hook.result.options).toBeNull();

    hook.result.retry();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(2);
    expect(attemptCountOf(hook.result)).toBe(2);
  });

  it('keeps what is on screen when a later read of the same choice fails', async () => {
    const { hook } = renderWeakSpots();
    await settle();
    loadMenu.mockRejectedValueOnce(new Error('disk'));
    invalidateQueries('progress');
    await settle();
    expect(attemptCountOf(hook.result)).toBe(3);
  });

  it('reads no window or items for a choice whose topic is gone, and says so with the fresh options', async () => {
    const { hook } = renderWeakSpots('t9');
    await settle();
    expect(loadWindow).not.toHaveBeenCalled();
    expect(loadItems).not.toHaveBeenCalled();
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
    loadMenu.mockClear();
    invalidateQueries('progress');
    invalidateQueries(['progress', 'weakSpots']);
    await settle();
    expect(loadMenu).not.toHaveBeenCalled();
    hook.focus();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
  });

  it('uses the key under progress that holds the choice', async () => {
    renderWeakSpots('t2');
    await settle();
    loadMenu.mockClear();
    invalidateQueries(['progress', 'weakSpots', { choice: 't2' }]);
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
    invalidateQueries(['progress', 'weakSpots', { choice: 't1' }]);
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
  });

  it('reads once on open, and an invalidation of the other roots reads nothing', async () => {
    renderWeakSpots();
    await settle();
    invalidateQueries('study', 'topics');
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(1);
  });

  it('reads a fresh menu, not the old one, when the choice changes before an invalidated menu has landed', async () => {
    const { hook, choose } = renderWeakSpots('t2');
    await settle();
    const held = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(held.promise);
    invalidateQueries('progress');
    await choose('t1');
    expect(loadMenu).toHaveBeenCalledTimes(3);
    held.resolve(MENU);
    await settle();
    expect(attemptCountOf(hook.result)).toBe(1);
  });

  it('imports no api module (Wave B reads the phone only)', () => {
    const source = readFileSync(new URL('../queries.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from '@\/api/);
  });
});

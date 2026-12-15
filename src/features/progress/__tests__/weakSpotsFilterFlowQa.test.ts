import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsJudgedItem, WeakSpotsTopicMenu } from '@/db/repositories/narrowReadRecords';
import type { AttemptContent, WeakSpots } from '../weakSpots';
import { buildContent, type ItemSpec } from './weakSpotsFixtures';
import { itemsOf, menuOf, serveWeakSpots } from './weakSpotsReadFakes';

/**
 * QA for the Weak spots topic filter end to end through the view (spec reviewer-weak-spots-topic-filter.md,
 * AC2, AC4 to AC9, AC11, D10 to D13): the real `ProgressView`, `useWeakSpotsTopicFilter`, `useWeakSpots` and
 * folds together, with only the two reads and the leaf components stubbed. The view is one scroll holding the scope row and
 * `WeakSpotsBody`; the body is rendered from the props the view hands it. A choice is made the way the student
 * makes it: through the scope row's `onChange`. Thirty newer attempts of a "Recent" topic sit in front of the
 * test topics, so the All window does not hold their content and every topic choice is a real content read.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: Object.assign(() => null, { displayName: 'PrimaryPill' }) }));
vi.mock('@/layout/tabletScale', () => ({ scaledControl: (size: number) => size }));
vi.mock('../actions', () => ({ loadWeakSpotsMenu: vi.fn(), loadWeakSpotsWindow: vi.fn(), loadWeakSpotsItems: vi.fn() }));
const stub = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('../components/ProgressTodaySection', () => stub('ProgressTodaySection'));
vi.mock('../components/RecentScoresSection', () => stub('RecentScoresSection'));
vi.mock('../components/RecentScoresSkeleton', () => stub('RecentScoresSkeleton'));
vi.mock('../components/TopicNoExamNote', () => stub('TopicNoExamNote'));
vi.mock('../hooks/useProgressTopicLink', () => ({ useProgressTopicLink: (filter: { choose: (choice: string) => void }) => ({ noExamTopicId: null, chooseTopic: filter.choose }) }));
vi.mock('../components/WeakSpotsSkeleton', () => stub('WeakSpotsSkeleton'));
vi.mock('../components/WeakSpotsContent', () => stub('WeakSpotsContent'));
vi.mock('../components/WeakSpotsNotice', () => stub('WeakSpotsNotice'));
vi.mock('../components/WeakSpotsScopeRow', () => stub('WeakSpotsScopeRow'));
vi.mock('../components/MostMissedRow', () => stub('MostMissedRow'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, byLabel, callComponent } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { AccessibilityInfo } = await import('react-native');
const { invalidateQueries } = await import('@/lib/query');
const { loadWeakSpotsItems, loadWeakSpotsMenu, loadWeakSpotsWindow } = await import('../actions');
const { ALL_TOPICS } = await import('../weakSpotsTopicFilter');
const { groupMostMissedBySourceAttempt } = await import('../mostMissedGroups');
const { describeGroupOpen } = await import('../weakSpotsText');
const { ProgressView } = await import('../components/ProgressView');
const { WeakSpotsBody } = await import('../components/WeakSpotsBody');
const { MostMissedExamGroup } = await import('../components/MostMissedExamGroup');

const loadItems = vi.mocked(loadWeakSpotsItems);
const loadMenu = vi.mocked(loadWeakSpotsMenu);
const loadWindow = vi.mocked(loadWeakSpotsWindow);
const serve = (contents: readonly AttemptContent[]) => serveWeakSpots({ menu: loadMenu, window: loadWindow, items: loadItems }, contents);
const itemsFrom = (contents: readonly AttemptContent[]) => itemsOf(contents, contents.map((content) => content.attempt.id));
const announce = vi.mocked(AccessibilityInfo.announceForAccessibility);

const wrong = (text: string): ItemSpec => ({ text, outcome: 'wrong' });
const right = (text: string): ItemSpec => ({ text, outcome: 'right' });
const pendingEssay: ItemSpec = { text: 'Explain photosynthesis.', type: 'essay', outcome: 'pending' };

// Newest first: one attempt of a deleted topic, 30 of Recent, then Algebra 1 attempt, Geometry 2, Essays 1 (only a
// pending essay) and Clean 2 (all right). All topics = 37 attempts; its window is the deleted one and 29 of Recent.
const DELETED = buildContent({ id: 'del', examId: 'exam-del', topicId: null, finishedAt: 500, items: [wrong('Gone?')] });
const RECENT = Array.from({ length: 30 }, (_, position) =>
  buildContent({ id: `rec-${position}`, examId: 'exam-rec', topicId: 't-rec', topicTitle: 'Recent', finishedAt: 400 - position, items: [wrong('Recent?')] }),
);
const ALGEBRA = buildContent({ id: 'alg', examId: 'exam-alg', examName: 'Algebra quiz', topicId: 't-alg', topicTitle: 'Algebra', finishedAt: 70, items: [wrong('Slope?'), wrong('Intercept?'), right('x?')] });
const GEOMETRY_1 = buildContent({ id: 'geo-1', examId: 'exam-geo', topicId: 't-geo', topicTitle: 'Geometry', finishedAt: 60, items: [wrong('Area?')] });
const GEOMETRY_2 = buildContent({ id: 'geo-2', examId: 'exam-geo', topicId: 't-geo', topicTitle: 'Geometry', finishedAt: 50, items: [wrong('Area?'), right('Angle?')] });
const ESSAYS = buildContent({ id: 'ess', examId: 'exam-ess', topicId: 't-ess', topicTitle: 'Essays', finishedAt: 40, items: [pendingEssay] });
const CLEAN_1 = buildContent({ id: 'cln-1', examId: 'exam-cln', topicId: 't-cln', topicTitle: 'Clean', finishedAt: 30, items: [right('One?')] });
const CLEAN_2 = buildContent({ id: 'cln-2', examId: 'exam-cln', topicId: 't-cln', topicTitle: 'Clean', finishedAt: 20, items: [right('Two?')] });
const EVERY: AttemptContent[] = [DELETED, ...RECENT, ALGEBRA, GEOMETRY_1, GEOMETRY_2, ESSAYS, CLEAN_1, CLEAN_2];

type ScopeRowProps = { scopeText: string; value: string; options: Array<{ id: string; label: string; sample: string }>; onChange: (value: string) => void };
type Folds = { openFolds: Record<string, boolean>; pageIndexes: Record<string, number>; setFoldOpen: (key: string, isOpen: boolean) => void; setPageIndex: (key: string, page: number) => void };
type ContentProps = { weakSpots: WeakSpots; topicTitle: string | null; folds: Folds };
type NoticeProps = { title: string; subtitle: string };

const view = () => renderHook(() => ProgressView());
type View = ReturnType<typeof view>;
const scopeRowOf = (hook: View) => allNamed(hook.result, 'WeakSpotsScopeRow')[0]?.props as ScopeRowProps | undefined;
/** What the body draws under the scope row, rendered from the props the view hands it. */
const bodyOf = (hook: View) => callComponent(WeakSpotsBody, allNamed(hook.result, 'WeakSpotsBody')[0].props as Parameters<typeof WeakSpotsBody>[0]);
const contentOf = (hook: View) => allNamed(bodyOf(hook), 'WeakSpotsContent')[0]?.props as ContentProps | undefined;
const noticeOf = (hook: View) => allNamed(bodyOf(hook), 'WeakSpotsNotice')[0]?.props as NoticeProps | undefined;
const skeletonOf = (hook: View) => allNamed(bodyOf(hook), 'WeakSpotsSkeleton')[0]?.props as { label: string; showScopeBone: boolean } | undefined;
const bodyButtons = (hook: View, name: 'Button' | 'PrimaryPill') => allNamed(bodyOf(hook), name).map((element) => element.props as { label: string; onPress: () => void });
/** Chooses from the scope row's TOPIC field, the student's way. */
async function choose(hook: View, value: string) {
  scopeRowOf(hook)?.onChange(value);
  await settle();
}
const shownAttemptIds = (hook: View) => contentOf(hook)?.weakSpots.mostMissed.map((question) => question.source.attemptId) ?? null;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  serve(EVERY);
});

describe('a fast switch between topics (AC4, D11)', () => {
  it('drops the older read when it finishes after the newer one', async () => {
    const hook = view();
    await settle();
    const algebraRead = deferred<WeakSpotsJudgedItem[]>();
    const geometryRead = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(algebraRead.promise).mockReturnValueOnce(geometryRead.promise);

    await choose(hook, 't-alg');
    await choose(hook, 't-geo');
    geometryRead.resolve(itemsFrom([GEOMETRY_1, GEOMETRY_2]));
    await settle();
    expect(contentOf(hook)?.topicTitle).toBe('Geometry');
    algebraRead.resolve(itemsFrom([ALGEBRA]));
    await settle();

    expect(contentOf(hook)?.topicTitle).toBe('Geometry');
    expect(contentOf(hook)?.weakSpots.attemptCount).toBe(2);
    expect(scopeRowOf(hook)).toMatchObject({ value: 't-geo', scopeText: 'From Geometry · 2 attempts' });
  });

  it('never shows the error of a read it already dropped', async () => {
    const hook = view();
    await settle();
    const algebraRead = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(algebraRead.promise);
    await choose(hook, 't-alg');
    await choose(hook, 't-geo');
    algebraRead.reject(new Error('disk'));
    await settle();
    expect(noticeOf(hook)).toBeUndefined();
    expect(contentOf(hook)?.topicTitle).toBe('Geometry');
  });

  it('shows the skeleton under the new scope row, never the old numbers, and lets the student choose again from it', async () => {
    const hook = view();
    await settle();
    expect(contentOf(hook)?.topicTitle).toBeNull();
    const algebraRead = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(algebraRead.promise);
    await choose(hook, 't-alg');

    expect(contentOf(hook)).toBeUndefined();
    expect(skeletonOf(hook)).toEqual({ label: 'Loading weak spots from Algebra', showScopeBone: false });
    expect(scopeRowOf(hook)).toMatchObject({ value: 't-alg', scopeText: 'From Algebra · 1 attempt' });
    await choose(hook, ALL_TOPICS);
    expect(contentOf(hook)?.topicTitle).toBeNull();
    expect(contentOf(hook)?.weakSpots.attemptCount).toBe(30);
    algebraRead.resolve([]);
  });

  it('reads the menu once for a run of choices, the window of each, and each attempt\'s items once while the menu holds', async () => {
    const hook = view();
    await settle();
    for (const topic of ['t-alg', 't-geo', 't-alg', ALL_TOPICS]) await choose(hook, topic);
    expect(loadMenu).toHaveBeenCalledTimes(1);
    expect(loadWindow.mock.calls).toEqual([[null], ['t-alg'], ['t-geo'], ['t-alg'], [null]]);
    expect(loadItems.mock.calls.map(([ids]) => ids.length)).toEqual([30, 1, 2]);
    expect(contentOf(hook)?.weakSpots.attemptCount).toBe(30);
  });
});

describe('the choice is narrowed and announced (AC1, AC2, AC11)', () => {
  it('lists topics newest first with counts, narrows to the topic window, and All brings the deleted topic back', async () => {
    const hook = view();
    await settle();
    expect(scopeRowOf(hook)?.options.map((option) => [option.id, option.sample])).toEqual([
      [ALL_TOPICS, '37 attempts'],
      ['t-rec', '30 attempts'],
      ['t-alg', '1 attempt'],
      ['t-geo', '2 attempts'],
      ['t-ess', '1 attempt'],
      ['t-cln', '2 attempts'],
    ]);
    expect(loadItems.mock.calls[0][0][0]).toBe('del');
    expect(shownAttemptIds(hook)).toContain('del');

    await choose(hook, 't-geo');
    expect(loadItems.mock.calls[1][0]).toEqual(['geo-1', 'geo-2']);
    expect(announce).toHaveBeenLastCalledWith('Weak spots from Geometry, 2 attempts');
    expect(shownAttemptIds(hook)).not.toContain('del');

    await choose(hook, 't-rec');
    expect(scopeRowOf(hook)).toMatchObject({ scopeText: 'From Recent · last 30 attempts' });
    expect(announce).toHaveBeenLastCalledWith('Weak spots from Recent, last 30 attempts');

    await choose(hook, ALL_TOPICS);
    expect(scopeRowOf(hook)).toMatchObject({ scopeText: 'From all your exams · last 30 attempts' });
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, last 30 attempts');
    expect(shownAttemptIds(hook)).toContain('del');
  });
});

describe('a chosen topic that disappears (AC6, D12, flag S4)', () => {
  it('falls back to All topics on the next read, announces it once, and reads the index once', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    announce.mockClear();
    loadMenu.mockClear();
    loadItems.mockClear();

    // Geometry is deleted elsewhere: its attempts now carry no topic, and still count under All topics.
    const after = EVERY.map((content) => (content.attempt.topicId === 't-geo' ? { ...content, attempt: { ...content.attempt, topicId: null, topicTitle: null } } : content));
    serve(after);
    invalidateQueries('progress');
    await settle();

    expect(scopeRowOf(hook)).toMatchObject({ value: ALL_TOPICS, scopeText: 'From all your exams · last 30 attempts' });
    expect(scopeRowOf(hook)?.options.map((option) => option.id)).not.toContain('t-geo');
    expect(scopeRowOf(hook)?.options[0].sample).toBe('37 attempts');
    expect(contentOf(hook)?.topicTitle).toBeNull();
    expect(contentOf(hook)?.weakSpots.attemptCount).toBe(30);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Weak spots from all your exams, last 30 attempts');
    expect(loadMenu).toHaveBeenCalledTimes(1);
    expect(loadItems).toHaveBeenCalledTimes(1);
  });

  it('falls back when the topic still exists but all its attempts are gone, found on coming back to the tab', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-alg');
    hook.blur();
    serve(EVERY.filter((content) => content !== ALGEBRA));
    invalidateQueries('progress');
    hook.focus();
    await settle();
    expect(scopeRowOf(hook)).toMatchObject({ value: ALL_TOPICS, scopeText: 'From all your exams · last 30 attempts' });
    expect(scopeRowOf(hook)?.options.map((option) => option.id)).not.toContain('t-alg');
    expect(contentOf(hook)?.topicTitle).toBeNull();
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, last 30 attempts');
  });

  it('puts every page back on 1 on the fall back, and keeps the open folds open', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    contentOf(hook)?.folds.setFoldOpen('missed', true);
    contentOf(hook)?.folds.setPageIndex('missed', 1);
    hook.rerender();
    expect(contentOf(hook)?.folds.pageIndexes.missed).toBe(1);

    serve(EVERY.filter((content) => content.attempt.topicId !== 't-geo'));
    invalidateQueries('progress');
    await settle();
    expect(scopeRowOf(hook)?.value).toBe(ALL_TOPICS);
    expect(contentOf(hook)?.folds.pageIndexes).toEqual({ topics: 0, types: 0, missed: 0 });
    expect(contentOf(hook)?.folds.openFolds.missed).toBe(true);
  });
});

describe('pages and folds on a switch (AC5, D10)', () => {
  it('puts every page back on 1 for each choice, and keeps open folds open through the skeleton', async () => {
    const hook = view();
    await settle();
    const folds = () => contentOf(hook)?.folds as Folds;
    folds().setFoldOpen('types', true);
    folds().setFoldOpen('missed', true);
    folds().setPageIndex('missed', 1);
    folds().setPageIndex('topics', 2);
    hook.rerender();

    const held = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(held.promise);
    await choose(hook, 't-geo');
    expect(skeletonOf(hook)).toBeDefined();
    held.resolve(itemsFrom([GEOMETRY_1, GEOMETRY_2]));
    await settle();
    expect(folds().pageIndexes).toEqual({ topics: 0, types: 0, missed: 0 });
    expect(folds().openFolds).toEqual({ topics: true, types: true, missed: true });

    folds().setPageIndex('missed', 1);
    hook.rerender();
    await choose(hook, ALL_TOPICS);
    expect(folds().pageIndexes.missed).toBe(0);
    expect(folds().openFolds.missed).toBe(true);
  });

  it('keeps the page when the same choice is only read again', async () => {
    const hook = view();
    await settle();
    contentOf(hook)?.folds.setFoldOpen('missed', true);
    contentOf(hook)?.folds.setPageIndex('missed', 1);
    hook.rerender();
    invalidateQueries('progress');
    await settle();
    expect(contentOf(hook)?.folds.pageIndexes.missed).toBe(1);
  });
});

describe('the empty states from real attempts (AC8)', () => {
  it('says Nothing scored yet for a topic of pending essays only, and Show all topics goes back to All, announced', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-ess');
    expect(noticeOf(hook)).toMatchObject({
      title: 'Nothing scored yet',
      subtitle: 'Your attempts in Essays have no scored questions yet. Mark your essay answers and they show up here.',
    });
    expect(scopeRowOf(hook)).toMatchObject({ value: 't-ess', scopeText: 'From Essays · 1 attempt' });
    const [showAll] = bodyButtons(hook, 'Button');
    expect(showAll.label).toBe('Show all topics');
    showAll.onPress();
    await settle();
    expect(scopeRowOf(hook)?.value).toBe(ALL_TOPICS);
    expect(contentOf(hook)?.topicTitle).toBeNull();
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, last 30 attempts');
  });

  it('says Nothing missed, naming the topic and its count, for a topic answered all right', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-cln');
    expect(noticeOf(hook)).toMatchObject({ title: 'Nothing missed', subtitle: 'You have not missed a question in your 2 attempts in Clean.' });
    expect(bodyButtons(hook, 'PrimaryPill')[0].label).toBe('New exam');
    expect(scopeRowOf(hook)?.value).toBe('t-cln');
  });

  it('says Nothing scored yet at All topics when every attempt is a pending essay, with no Show all topics', async () => {
    serve([ESSAYS]);
    const hook = view();
    await settle();
    expect(noticeOf(hook)).toMatchObject({ title: 'Nothing scored yet', subtitle: 'Your attempts have no scored questions yet. Mark your essay answers and they show up here.' });
    expect(bodyButtons(hook, 'Button')).toHaveLength(0);
    expect(scopeRowOf(hook)).toMatchObject({ scopeText: 'From all your exams · 1 attempt' });
  });

  it('says No scores yet with no scope row and no topic field when nothing was finished', async () => {
    serve([]);
    const hook = view();
    await settle();
    expect(noticeOf(hook)?.title).toBe('No scores yet');
    expect(scopeRowOf(hook)).toBeUndefined();
  });
});

describe('Try again keeps the filter (AC9)', () => {
  it('keeps the scope row and the topic through the error and the re-read', async () => {
    const hook = view();
    await settle();
    loadItems.mockRejectedValueOnce(new Error('disk'));
    await choose(hook, 't-alg');
    expect(noticeOf(hook)).toMatchObject({ title: 'Could not read your weak spots' });
    expect(scopeRowOf(hook)).toMatchObject({ value: 't-alg', scopeText: 'From Algebra · 1 attempt' });

    const menu = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(menu.promise);
    bodyButtons(hook, 'PrimaryPill')[0].onPress();
    await settle();
    expect(scopeRowOf(hook)).toMatchObject({ value: 't-alg', scopeText: 'From Algebra · 1 attempt' });
    expect(skeletonOf(hook)).toEqual({ label: 'Loading weak spots from Algebra', showScopeBone: false });

    menu.resolve(menuOf(EVERY));
    await settle();
    expect(loadMenu).toHaveBeenCalledTimes(2);
    expect(scopeRowOf(hook)?.value).toBe('t-alg');
    expect(contentOf(hook)?.topicTitle).toBe('Algebra');
  });

  it('lets the student leave a failed topic for All topics from the error', async () => {
    const hook = view();
    await settle();
    loadItems.mockRejectedValueOnce(new Error('disk'));
    await choose(hook, 't-alg');
    await choose(hook, ALL_TOPICS);
    expect(noticeOf(hook)).toBeUndefined();
    expect(contentOf(hook)?.weakSpots.attemptCount).toBe(30);
  });
});

describe('Most missed under a filter (AC7, D13)', () => {
  it('groups the topic questions under the topic attempt and its whole miss count', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-alg');
    const content = contentOf(hook) as ContentProps;
    const groups = groupMostMissedBySourceAttempt(content.weakSpots.mostMissed);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ sourceAttemptId: 'alg', examName: 'Algebra quiz', missedItemCount: 2 });
  });

  it('opens the attempt results from the group header under a filter', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    const [group] = groupMostMissedBySourceAttempt((contentOf(hook) as ContentProps).weakSpots.mostMissed);
    expect(group.sourceAttemptId).toBe('geo-1');
    const tree = callComponent(MostMissedExamGroup, { group, now: 100 });
    (byLabel(tree, describeGroupOpen(group, 100))?.props as { onPress: () => void }).onPress();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/results', params: { id: 'geo-1' } });
  });
});

describe('no state after unmount', () => {
  it('sets nothing when a topic read finishes after the tab is gone', async () => {
    const hook = view();
    await settle();
    const held = deferred<WeakSpotsJudgedItem[]>();
    loadItems.mockReturnValueOnce(held.promise);
    await choose(hook, 't-geo');
    hook.unmount();
    held.resolve(itemsFrom([GEOMETRY_1, GEOMETRY_2]));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('neither falls back nor announces when the read that finds the topic gone ends after unmount', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    announce.mockClear();
    const held = deferred<WeakSpotsTopicMenu>();
    loadMenu.mockReturnValueOnce(held.promise);
    invalidateQueries('progress');
    await settle();
    hook.unmount();
    held.resolve(menuOf([ALGEBRA]));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('Recent scores follows the TOPIC field (redesign R-3, D-1)', () => {
  type Scores = { bars: Array<{ attemptId: string }>; averagePercent: number | null; changePercent: number | null };
  const recentOf = (hook: View) => allNamed(hook.result, 'RecentScoresSection')[0]?.props.scores as Scores | undefined;

  it('at All topics draws the 10 newest finished attempts of the window, oldest first, with the change line', async () => {
    const hook = view();
    await settle();
    const ids = recentOf(hook)?.bars.map((bar) => bar.attemptId);
    expect(ids).toEqual(['rec-8', 'rec-7', 'rec-6', 'rec-5', 'rec-4', 'rec-3', 'rec-2', 'rec-1', 'rec-0', 'del']);
    expect(recentOf(hook)?.changePercent).not.toBeNull();
  });

  it('with Geometry chosen draws only Geometry\'s two attempts, and no change line', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    expect(recentOf(hook)?.bars.map((bar) => bar.attemptId)).toEqual(['geo-2', 'geo-1']);
    expect(recentOf(hook)?.changePercent).toBeNull();
  });

  it('with a topic of only unscored essays draws no Recent scores', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-ess');
    expect(recentOf(hook)).toBeUndefined();
  });
});

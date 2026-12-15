import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsTopicFilter } from '../hooks/useWeakSpotsTopicFilter';
import type { WeakSpots } from '../weakSpots';
import { ALL_TOPICS, type TopicFilterOptions } from '../weakSpotsTopicFilter';

/**
 * The Weak spots view under the topic filter. The view is one scroll with the scope row first and the body under
 * it in every state (so the row is never remounted); the body is the skeleton, the read error, an empty state
 * or the sections. Also: "Nothing scored yet" at All (a pending essay is never "Nothing missed"), and the pages
 * going back to 1 on a change of choice.
 */

const screen = vi.hoisted(() => ({ filter: null as unknown }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: Object.assign(() => null, { displayName: 'PrimaryPill' }) }));
vi.mock('@/layout/tabletScale', () => ({ scaledControl: (size: number) => size }));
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
vi.mock('../hooks/useWeakSpotsTopicFilter', () => ({ useWeakSpotsTopicFilter: () => screen.filter }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, nameOf } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { ProgressView } = await import('../components/ProgressView');
const { WeakSpotsBody } = await import('../components/WeakSpotsBody');

const OPTIONS: TopicFilterOptions = {
  allCount: 55,
  topics: [
    { topicId: 't1', title: 'Algebra basics', attemptCount: 42 },
    { topicId: 't2', title: 'Geometry', attemptCount: 4 },
  ],
};
const weak = (overrides: Partial<WeakSpots> = {}): WeakSpots => ({ attemptCount: 30, missedItemCount: 2, judgedItemCount: 9, missPercent: 22, topics: [], types: [], mostMissed: [], recentScores: { bars: [], averagePercent: null, changePercent: null }, ...overrides });

type State = { status: 'loading' | 'error' } | { status: 'ready'; weakSpots: WeakSpots };
type Control = { choice?: string; options?: TopicFilterOptions | null; retry?: () => void; choose?: () => void; showAllTopics?: () => void };
const filterOf = (state: State, control: Control = {}): WeakSpotsTopicFilter => {
  const filter = {
    ...state,
    choice: control.choice ?? ALL_TOPICS,
    options: control.options === undefined ? OPTIONS : control.options,
    retry: control.retry ?? vi.fn(),
    choose: control.choose ?? vi.fn(),
    showAllTopics: control.showAllTopics ?? vi.fn(),
  };
  screen.filter = filter;
  return filter as unknown as WeakSpotsTopicFilter;
};

/** The view's root is the tour's scroll provider around the ScrollView; the tests read the ScrollView. */
const scrollOf = (tree: unknown) => (tree as { props: { children: unknown } }).props.children;
const view = () => renderHook(() => scrollOf(ProgressView()));
const body = (filter: WeakSpotsTopicFilter, hasScopeRow = true, topicTitle: string | null = null) =>
  renderHook(() =>
    WeakSpotsBody({
      filter,
      topicTitle,
      hasScopeRow,
      folds: {} as never,
      scroll: { onFoldLayout: vi.fn(), keepFoldInView: vi.fn() },
    }),
  ).result;
type Notice = { icon: string; title: string; subtitle: string };
const noticeOf = (tree: unknown) => allNamed(tree, 'WeakSpotsNotice')[0].props as unknown as Notice;
type Root = { type: unknown; props: { children: Array<{ type: unknown; key: unknown; props: Record<string, unknown> } | null> } };
/** The view draws TODAY, the Topic-link note, the scope row, Recent scores, then the body. */
const SCOPE_ROW_INDEX = 2;
const BODY_INDEX = 4;
const rootOf = (tree: unknown) => tree as Root;
const scopeRowOf = (tree: unknown) => rootOf(tree).props.children[SCOPE_ROW_INDEX];

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanupHooks());

describe('the Weak spots view: one scroll, the scope row first', () => {
  it('has the scope row as the first child of the single scroll, and the body as the second', () => {
    filterOf({ status: 'ready', weakSpots: weak() }, { choice: 't2' });
    const tree = view().result;
    expect(nameOf(tree as never)).toBe('ScrollView');
    expect(scopeRowOf(tree)?.props).toMatchObject({
      scopeText: 'From Geometry · 4 attempts',
      value: 't2',
    });
    expect(nameOf(rootOf(tree).props.children[BODY_INDEX] as never)).toBe('WeakSpotsBody');
    expect(allNamed(tree, 'ScrollView')).toHaveLength(1);
  });

  it('gives the scope row All topics first, and the choose handler of the filter', () => {
    const choose = vi.fn();
    filterOf({ status: 'loading' }, { choose });
    const row = scopeRowOf(view().result);
    expect(row?.props).toMatchObject({ scopeText: 'From all your exams · last 30 attempts', value: ALL_TOPICS, onChange: choose });
    expect(row?.props.options).toHaveLength(3);
  });

  it('draws no scope row, and tells the body so, until the options are known and while nothing was finished', () => {
    filterOf({ status: 'loading' }, { options: null });
    let tree = view().result;
    expect(scopeRowOf(tree)).toBeNull();
    expect(rootOf(tree).props.children[BODY_INDEX]?.props.hasScopeRow).toBe(false);
    filterOf({ status: 'ready', weakSpots: weak({ attemptCount: 0 }) }, { options: { allCount: 0, topics: [] } });
    tree = view().result;
    expect(scopeRowOf(tree)).toBeNull();
  });

  it('keeps the scope row in the same place, of the same type, with no key, through skeleton, content, error, retry and empty', () => {
    const hook = view();
    const states: Array<[State, Control]> = [
      [{ status: 'loading' }, { choice: 't1' }],
      [{ status: 'ready', weakSpots: weak() }, { choice: 't1' }],
      [{ status: 'error' }, { choice: 't1' }],
      [{ status: 'loading' }, { choice: 't1' }],
      [{ status: 'ready', weakSpots: weak({ missedItemCount: 0 }) }, { choice: 't1' }],
      [{ status: 'ready', weakSpots: weak({ missedItemCount: 0, judgedItemCount: 0 }) }, { choice: 't2' }],
    ];
    const seen = states.map(([state, control]) => {
      filterOf(state, control);
      hook.rerender();
      const root = rootOf(hook.result);
      const row = scopeRowOf(hook.result);
      return { root: nameOf(hook.result as never), count: root.props.children.length, rowType: row?.type, rowKey: row?.key };
    });
    expect(new Set(seen.map((item) => item.root))).toEqual(new Set(['ScrollView']));
    expect(new Set(seen.map((item) => item.count))).toEqual(new Set([5]));
    expect(new Set(seen.map((item) => item.rowType)).size).toBe(1);
    expect(seen[0].rowType).toBeDefined();
    expect(new Set(seen.map((item) => item.rowKey))).toEqual(new Set([null]));
  });

  it('never draws the scope row inside the body, whatever the state', () => {
    const states: State[] = [{ status: 'loading' }, { status: 'error' }, { status: 'ready', weakSpots: weak() }, { status: 'ready', weakSpots: weak({ missedItemCount: 0 }) }];
    for (const state of states) expect(allNamed(body(filterOf(state)), 'WeakSpotsScopeRow')).toHaveLength(0);
  });

  it('puts every page back on 1 when the choice changes, and keeps the open folds open', () => {
    filterOf({ status: 'ready', weakSpots: weak() });
    const hook = view();
    type Folds = { openFolds: Record<string, boolean>; pageIndexes: Record<string, number>; setFoldOpen: (key: string, isOpen: boolean) => void; setPageIndex: (key: string, page: number) => void };
    const folds = () => (rootOf(hook.result).props.children[BODY_INDEX]?.props as { folds: Folds }).folds;
    folds().setFoldOpen('missed', true);
    folds().setPageIndex('missed', 2);
    folds().setPageIndex('types', 1);
    hook.rerender();
    expect(folds().pageIndexes).toMatchObject({ missed: 2, types: 1 });

    filterOf({ status: 'ready', weakSpots: weak() }, { choice: 't1' });
    hook.rerender();
    expect(folds().pageIndexes).toEqual({ topics: 0, types: 0, missed: 0 });
    expect(folds().openFolds.missed).toBe(true);
  });

  it('keeps the open folds through the skeleton of a filter change', () => {
    filterOf({ status: 'ready', weakSpots: weak() });
    const hook = view();
    type Folds = { openFolds: Record<string, boolean>; setFoldOpen: (key: string, isOpen: boolean) => void };
    const folds = () => (rootOf(hook.result).props.children[BODY_INDEX]?.props as { folds: Folds }).folds;
    folds().setFoldOpen('types', true);
    filterOf({ status: 'loading' }, { choice: 't1' });
    hook.rerender();
    filterOf({ status: 'ready', weakSpots: weak() }, { choice: 't1' });
    hook.rerender();
    expect(folds().openFolds.types).toBe(true);
  });
});

describe('the Weak spots body: skeleton and error', () => {
  it('shows the skeleton with the field and scope bones on the first load, labelled plainly', () => {
    const tree = body(filterOf({ status: 'loading' }, { options: null }), false);
    expect(allNamed(tree, 'WeakSpotsSkeleton')[0].props).toMatchObject({ showScopeBone: true, label: 'Loading weak spots' });
  });

  it('shows the skeleton with no bones, labelled with the topic, once the scope row is there', () => {
    const tree = body(filterOf({ status: 'loading' }, { choice: 't2' }), true, 'Geometry');
    expect(allNamed(tree, 'WeakSpotsSkeleton')[0].props).toMatchObject({ showScopeBone: false, label: 'Loading weak spots from Geometry' });
  });

  it('shows Try again on a read error, and it reads again', () => {
    const retry = vi.fn();
    const tree = body(filterOf({ status: 'error' }, { retry }));
    expect(noticeOf(tree)).toMatchObject({ icon: 'error', title: 'Could not read your weak spots' });
    (allNamed(tree, 'PrimaryPill')[0].props as { label: string; onPress: () => void }).onPress();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('the Weak spots body: empty states', () => {
  it('shows No scores yet with New exam when nothing was finished', () => {
    const tree = body(filterOf({ status: 'ready', weakSpots: weak({ attemptCount: 0, missedItemCount: 0, judgedItemCount: 0 }) }, { options: { allCount: 0, topics: [] } }), false);
    expect(noticeOf(tree)).toMatchObject({ title: 'No scores yet', subtitle: 'Finish an exam first.\nYour scores and weak spots show up here.' });
    (allNamed(tree, 'PrimaryPill')[0].props as { onPress: () => void }).onPress();
    expect(router.push).toHaveBeenCalledWith('/exam/new');
  });

  it('shows Nothing missed at All topics, as attempts, when every judged item was right', () => {
    const tree = body(filterOf({ status: 'ready', weakSpots: weak({ missedItemCount: 0 }) }));
    expect(noticeOf(tree)).toMatchObject({ icon: 'check', title: 'Nothing missed', subtitle: 'You have not missed a question in your last 30 attempts.' });
  });

  it('names the topic in Nothing missed, with New exam kept', () => {
    const tree = body(filterOf({ status: 'ready', weakSpots: weak({ attemptCount: 4, missedItemCount: 0 }) }, { choice: 't2' }), true, 'Geometry');
    expect(noticeOf(tree)).toMatchObject({ title: 'Nothing missed', subtitle: 'You have not missed a question in your 4 attempts in Geometry.' });
    expect(allNamed(tree, 'PrimaryPill')[0].props).toMatchObject({ label: 'New exam' });
  });

  it('shows Nothing scored yet, not Nothing missed, at All topics when every item is a pending essay', () => {
    const tree = body(filterOf({ status: 'ready', weakSpots: weak({ missedItemCount: 0, judgedItemCount: 0 }) }));
    expect(noticeOf(tree)).toMatchObject({
      icon: 'progress',
      title: 'Nothing scored yet',
      subtitle: 'Your attempts have no scored questions yet. Mark your essay answers and they show up here.',
    });
    expect(allNamed(tree, 'Button')).toHaveLength(0);
  });

  it('shows Nothing scored yet under a topic, naming it, with Show all topics that sets All', () => {
    const showAllTopics = vi.fn();
    const tree = body(filterOf({ status: 'ready', weakSpots: weak({ attemptCount: 2, missedItemCount: 0, judgedItemCount: 0 }) }, { choice: 't2', showAllTopics }), true, 'Geometry');
    expect(noticeOf(tree)).toMatchObject({
      title: 'Nothing scored yet',
      subtitle: 'Your attempts in Geometry have no scored questions yet. Mark your essay answers and they show up here.',
    });
    const button = allNamed(tree, 'Button')[0].props as { label: string; variant: string; onPress: () => void };
    expect([button.label, button.variant]).toEqual(['Show all topics', 'outline']);
    button.onPress();
    expect(showAllTopics).toHaveBeenCalledTimes(1);
  });

  it('hands the sections the chosen topic title, and none at All topics', () => {
    expect(allNamed(body(filterOf({ status: 'ready', weakSpots: weak() }, { choice: 't1' }), true, 'Algebra basics'), 'WeakSpotsContent')[0].props).toMatchObject({ topicTitle: 'Algebra basics' });
    expect(allNamed(body(filterOf({ status: 'ready', weakSpots: weak() })), 'WeakSpotsContent')[0].props).toMatchObject({ topicTitle: null });
  });
});

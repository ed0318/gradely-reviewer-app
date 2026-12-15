import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeakSpotsTopicFilter } from '../hooks/useWeakSpotsTopicFilter';
import type { RecentScores } from '../recentScores';
import type { WeakSpots } from '../weakSpots';
import { ALL_TOPICS, type TopicFilterOptions } from '../weakSpotsTopicFilter';

/**
 * QA for R-3 (docs/specs/reviewer-redesign.md, "UI/UX (Phase 1)" R-3 and its empty-state table): the Progress overview.
 * TODAY always shows; the TOPIC field sits above Recent scores (D-1); Recent scores shows its bars, average and,
 * only with 10, the change line in words; it is hidden with no score, with only unscored essays and on a read error;
 * the D-6 note shows above the field; the chart keeps its old look on Exam detail.
 */

const screen = vi.hoisted(() => ({ filter: null as unknown, noExamTopicId: null as string | null }));
const stub = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('react-native-svg', () => ({ default: () => null, Line: () => null, Path: () => null }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('../components/ProgressTodaySection', () => stub('ProgressTodaySection'));
vi.mock('../components/RecentScoresSkeleton', () => stub('RecentScoresSkeleton'));
vi.mock('../components/TopicNoExamNote', () => stub('TopicNoExamNote'));
vi.mock('../components/WeakSpotsBody', () => stub('WeakSpotsBody'));
vi.mock('../components/WeakSpotsScopeRow', () => stub('WeakSpotsScopeRow'));
vi.mock('../hooks/useWeakSpotsTopicFilter', () => ({ useWeakSpotsTopicFilter: () => screen.filter }));
vi.mock('../hooks/useProgressTopicLink', () => ({
  useProgressTopicLink: (filter: { choose: (choice: string) => void }) => ({ noExamTopicId: screen.noExamTopicId, chooseTopic: filter.choose }),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, collectElements, nameOf, textsIn } = await import('@/testing/elementTree');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { ProgressView } = await import('../components/ProgressView');
const { RecentScoresSection } = await import('../components/RecentScoresSection');
const { ScoreChart } = await import('../components/ScoreChart');
const { buildRecentScores } = await import('../recentScores');

const OPTIONS: TopicFilterOptions = { allCount: 12, topics: [{ topicId: 't1', title: 'Algebra', attemptCount: 12 }] };
const NO_SCORES: RecentScores = { bars: [], averagePercent: null, changePercent: null };
const weak = (overrides: Partial<WeakSpots> = {}): WeakSpots => ({ attemptCount: 12, missedItemCount: 2, judgedItemCount: 9, missPercent: 22, topics: [], types: [], mostMissed: [], recentScores: NO_SCORES, ...overrides });

type State = { status: 'loading' | 'error' } | { status: 'ready'; weakSpots: WeakSpots };
const filterOf = (state: State, options: TopicFilterOptions | null = OPTIONS, choice = ALL_TOPICS) => {
  screen.filter = { ...state, choice, options, retry: vi.fn(), choose: vi.fn(), showAllTopics: vi.fn() } as unknown as WeakSpotsTopicFilter;
};

/** `percents` newest first, one finished attempt per day, each of a 100-point exam. */
const attemptsOf = (percents: number[]) =>
  percents.map((percent, index) => ({ id: `a${index}`, examId: `e${index}`, examName: `Drill ${index}`, topicId: 't1', topicTitle: 'Algebra', attemptNumber: 1, finishedAt: Date.UTC(2026, 11, 14 - index, 4), score: percent, totalPoints: 100 }));
const scoresOf = (percents: number[]) => buildRecentScores(attemptsOf(percents));

const PARTS = ['ProgressTodaySection', 'TopicNoExamNote', 'WeakSpotsScopeRow', 'RecentScoresSkeleton', 'RecentScoresSection', 'WeakSpotsBody'];
const drawnParts = () =>
  collectElements(renderHook(() => ProgressView()).result)
    .map(nameOf)
    .filter((name) => PARTS.includes(name));

beforeEach(() => {
  screen.noExamTopicId = null;
  vi.clearAllMocks();
});
afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});

describe('the Progress overview, top to bottom (R-3, D-1)', () => {
  it('draws TODAY, the TOPIC field, Recent scores, then Weak spots', () => {
    filterOf({ status: 'ready', weakSpots: weak({ recentScores: scoresOf([80, 60, 70]) }) });
    expect(drawnParts()).toEqual(['ProgressTodaySection', 'WeakSpotsScopeRow', 'RecentScoresSection', 'WeakSpotsBody']);
  });

  it('with 0 finished exams shows TODAY and the empty Weak spots (with New exam), and no field or Recent scores', () => {
    filterOf({ status: 'ready', weakSpots: weak({ attemptCount: 0, judgedItemCount: 0, missedItemCount: 0 }) }, { allCount: 0, topics: [] });
    expect(drawnParts()).toEqual(['ProgressTodaySection', 'WeakSpotsBody']);
  });

  it('with only unscored essays hides Recent scores (no percent exists)', () => {
    filterOf({ status: 'ready', weakSpots: weak({ judgedItemCount: 0, missedItemCount: 0 }) });
    expect(drawnParts()).toEqual(['ProgressTodaySection', 'WeakSpotsScopeRow', 'WeakSpotsBody']);
  });

  it('on a read error keeps TODAY and leaves the error to Weak spots, with no Recent scores', () => {
    filterOf({ status: 'error' });
    expect(drawnParts()).toEqual(['ProgressTodaySection', 'WeakSpotsScopeRow', 'WeakSpotsBody']);
  });

  it('while reading shows the Recent scores skeleton, but not on a phone already known to have no exam', () => {
    filterOf({ status: 'loading' });
    expect(drawnParts()).toContain('RecentScoresSkeleton');
    cleanupHooks();
    filterOf({ status: 'loading' }, null);
    expect(drawnParts()).toContain('RecentScoresSkeleton');
    cleanupHooks();
    filterOf({ status: 'loading' }, { allCount: 0, topics: [] });
    expect(drawnParts()).not.toContain('RecentScoresSkeleton');
  });

  it('hands Recent scores the scores Weak spots worked out for the chosen topic', () => {
    const scores = scoresOf([90, 80]);
    filterOf({ status: 'ready', weakSpots: weak({ recentScores: scores }) }, OPTIONS, 't1');
    const section = allNamed(renderHook(() => ProgressView()).result, 'RecentScoresSection')[0];
    expect(section.props.scores).toBe(scores);
  });

  it('puts the "no finished exam yet" note above the TOPIC field when sent from such a topic (D-6)', () => {
    screen.noExamTopicId = 'never-finished';
    filterOf({ status: 'ready', weakSpots: weak({ recentScores: scoresOf([50]) }) });
    expect(drawnParts().slice(0, 3)).toEqual(['ProgressTodaySection', 'TopicNoExamNote', 'WeakSpotsScopeRow']);
    expect(allNamed(renderHook(() => ProgressView()).result, 'TopicNoExamNote')[0].props.topicId).toBe('never-finished');
  });
});

describe('Recent scores (R-3 ACs)', () => {
  type ChartProps = { inputs: Array<{ percent: number }>; barCount: number; showAttemptNumbers: boolean; title: string; accessibilityLabel: string };
  const draw = (scores: RecentScores) => renderHook(() => RecentScoresSection({ scores })).result;
  const chartOf = (tree: unknown) => allNamed(tree, 'ScoreChart')[0].props as unknown as ChartProps;

  it('draws nothing with no scored exam', () => {
    expect(draw(NO_SCORES)).toBeNull();
  });

  it('12 finished attempts: 10 bars oldest to newest, their average and the change in words', () => {
    // Newest first: five at 80, five at 60, then two old 0s that fall outside the 10.
    const tree = draw(scoresOf([80, 80, 80, 80, 80, 60, 60, 60, 60, 60, 0, 0]));
    const chart = chartOf(tree);
    expect(chart.inputs.map((input) => input.percent)).toEqual([60, 60, 60, 60, 60, 80, 80, 80, 80, 80]);
    expect(chart).toMatchObject({ barCount: 10, showAttemptNumbers: false, title: 'Last 10 scores' });
    expect(textsIn(tree)).toEqual(['Average 70%', 'Up 20% on the 5 before']);
    expect(allNamed(tree, 'ProgressEyebrow')[0].props).toMatchObject({ label: 'RECENT SCORES', count: 10 });
  });

  it('3 attempts: 3 bars and the average, and no change line', () => {
    const tree = draw(scoresOf([90, 60, 30]));
    expect(chartOf(tree).inputs).toHaveLength(3);
    expect(chartOf(tree).title).toBe('Last 3 scores');
    expect(textsIn(tree)).toEqual(['Average 60%']);
  });

  it('a fall reads "Down" and no change reads "No change" in words, so colour is never the only signal (the colour itself is checked on the device)', () => {
    const down = draw(scoresOf([70, 70, 70, 70, 70, 80, 80, 80, 80, 80]));
    expect(textsIn(down)[1]).toBe('Down 10% on the 5 before');
    expect(textsIn(draw(scoresOf([50, 50, 50, 50, 50, 50, 50, 50, 50, 50])))[1]).toBe('No change from the 5 before');
  });

  it('is the tour target progress.scores', () => {
    const tree = draw(scoresOf([50])) as { props: Record<string, unknown> };
    expect(nameOf(tree as never)).toBe('TourTarget');
    expect(tree.props.id).toBe('progress.scores');
  });

  it('reads the chart as one sentence with each exam, its Manila date and percent, newest first (D-3)', () => {
    const label = chartOf(draw(scoresOf([80, 60]))).accessibilityLabel;
    expect(label).toBe('Last 2 scores, newest first. Drill 0, 14 Dec, 80 percent. Drill 1, 13 Dec, 60 percent.');
  });
});

describe('ScoreChart: Recent scores mode, and Exam detail unchanged', () => {
  const inputs = (count: number) => Array.from({ length: count }, (_, index) => ({ attemptNumber: index + 1, percent: 50 + index }));
  const drawChart = (props: Record<string, unknown>) => {
    const hook = renderHook(() => callComponent(ScoreChart, props));
    const plot = allNamed(hook.result, 'View').find((view) => typeof view.props.onLayout === 'function');
    (plot?.props.onLayout as (event: unknown) => void)({ nativeEvent: { layout: { width: 320 } } });
    hook.rerender();
    return hook.result;
  };
  const percentLabels = (tree: unknown) => textsIn(tree).filter((text) => text.endsWith('%'));
  const numberLabels = (tree: unknown) => textsIn(tree).filter((text) => text.startsWith('#'));

  it('on Exam detail keeps "Last 6 attempts", the #n under each bar and the old spoken sentence', () => {
    const tree = drawChart({ inputs: inputs(6), tries: 8 });
    expect(textsIn(tree)[0]).toBe('Last 6 attempts');
    expect(numberLabels(tree)).toEqual(['#1', '#2', '#3', '#4', '#5', '#6']);
    expect(percentLabels(tree)).toHaveLength(6);
    expect((tree as { props: { accessibilityLabel: string } }).props.accessibilityLabel).toBe('Scores for the last 6 attempts: 50, 51, 52, 53, 54, 55 percent');
  });

  it('on Recent scores draws 10 bars with no #n and its own title and label', () => {
    const tree = drawChart({ inputs: inputs(10), tries: 10, barCount: 10, showAttemptNumbers: false, title: 'Last 10 scores', accessibilityLabel: 'spoken' });
    expect(textsIn(tree)[0]).toBe('Last 10 scores');
    expect(numberLabels(tree)).toEqual([]);
    expect(percentLabels(tree)).toHaveLength(10);
    expect((tree as { props: { accessibilityLabel: string } }).props.accessibilityLabel).toBe('spoken');
  });

  it('at large text keeps only the newest bar\'s percent on Recent scores, and every label on Exam detail', () => {
    setFontScale(2);
    expect(percentLabels(drawChart({ inputs: inputs(10), tries: 10, barCount: 10, showAttemptNumbers: false }))).toEqual(['59%']);
    expect(percentLabels(drawChart({ inputs: inputs(6), tries: 6 }))).toHaveLength(6);
  });
});

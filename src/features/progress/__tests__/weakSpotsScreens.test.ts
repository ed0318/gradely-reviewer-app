import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MostMissedQuestion, TopicTrend, WeakSpots } from '../weakSpots';
import { buildContent, toQuestionsAndAnswers, type ItemSpec } from './weakSpotsFixtures';

/**
 * Weak spots past the pure ranking: the miss count of a most-missed group is the count Results shows
 * for that attempt, a window where every topic was deleted, the summary and folds the view composes.
 */

const screen = vi.hoisted(() => ({ fontScale: 1 }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), useWindowDimensions: () => ({ width: 390, height: 844, fontScale: screen.fontScale, scale: 3 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: Object.assign(() => null, { displayName: 'PrimaryPill' }) }));
vi.mock('@/layout/tabletScale', () => ({ scaledControl: (size: number) => size }));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
const stub = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('../components/WeakSpotsSkeleton', () => stub('WeakSpotsSkeleton'));
vi.mock('../components/TopicTrendsSection', () => stub('TopicTrendsSection'));
vi.mock('../components/TopicTrendRow', () => stub('TopicTrendRow'));
vi.mock('../components/MissedTypesSection', () => stub('MissedTypesSection'));
vi.mock('../components/MostMissedSection', () => stub('MostMissedSection'));
vi.mock('../components/WeakSpotsFold', () => stub('WeakSpotsFold'));
vi.mock('../components/WeakSpotsSummary', () => stub('WeakSpotsSummary'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { buildRetakeOptions } = await import('@/features/exams/retakeOptions');
const optionsInput = (content: Parameters<typeof toQuestionsAndAnswers>[0]) => {
  const { questions, answers } = toQuestionsAndAnswers(content);
  return [questions, answers] as const;
};
const { buildWeakSpots, rankMostMissedQuestions } = await import('../weakSpots');
const { useWeakSpotsFolds } = await import('../hooks/useWeakSpotsFolds');
const { useKeepFoldInView } = await import('../hooks/useKeepFoldInView');
const { WeakSpotsContent } = await import('../components/WeakSpotsContent');

const wrong = (text: string, type: ItemSpec['type'] = 'identification'): ItemSpec => ({ text, type, outcome: 'wrong' });
const right = (text: string, type: ItemSpec['type'] = 'identification'): ItemSpec => ({ text, type, outcome: 'right' });

const QUESTION: MostMissedQuestion = {
  key: 'k',
  questionText: 'What is the slope of y = 3x + 2?',
  type: 'multiple',
  topicTitle: 'Algebra basics',
  examName: 'Quiz 2',
  missedCount: 3,
  seenCount: 4,
  lastMissedAt: 1,
  source: { attemptId: 'a', missedItemCount: 5 },
};

beforeEach(() => {
  vi.clearAllMocks();
  screen.fontScale = 1;
});
afterEach(() => cleanupHooks());

describe('the most-missed miss count matches Results', () => {
  it('shows the same count of missed items that Results gives for that attempt', () => {
    const items: ItemSpec[] = [
      wrong('Q'),
      { text: 'blank', outcome: 'blank' },
      { text: 'essay marked wrong', type: 'essay', outcome: 'wrong' },
      { text: 'essay not marked', type: 'essay', outcome: 'pending' },
      wrong('tf', 'truefalse'),
      wrong('mc', 'multiple'),
      right('ok'),
    ];
    const content = buildContent({ id: 'source', finishedAt: 10, items });
    const row = rankMostMissedQuestions([content]).find((candidate) => candidate.questionText === 'Q');
    const results = buildRetakeOptions(...optionsInput(content));
    expect(row?.source).toEqual({ attemptId: 'source', missedItemCount: results.missed?.itemCount });
    expect(row?.source.missedItemCount).toBe(5);
  });

  it('counts every group by its own attempt when the same question was missed in different exams of a topic', () => {
    const older = buildContent({ id: 'older', examId: 'exam-1', examName: 'Quiz 1', finishedAt: 1, items: [wrong('Q'), wrong('a'), wrong('b')] });
    const newer = buildContent({ id: 'newer', examId: 'exam-2', examName: 'Quiz 2', finishedAt: 2, items: [wrong('Q '), right('c')] });
    const [row] = rankMostMissedQuestions([newer, older]);
    expect(row).toMatchObject({ missedCount: 2, examName: 'Quiz 2' });
    expect(row.source).toEqual({ attemptId: 'newer', missedItemCount: buildRetakeOptions(...optionsInput(newer)).missed?.itemCount });
  });
});

describe('a window where every topic was deleted (AC3.3)', () => {
  it('has no topic trends but still ranks the types and the most-missed questions, with no topic name', () => {
    const found = buildWeakSpots([
      buildContent({ id: 'a', topicId: null, examId: 'exam-1', finishedAt: 1, items: [wrong('Q'), right('R')] }),
      buildContent({ id: 'b', topicId: null, examId: 'exam-2', finishedAt: 2, items: [wrong('Q')] }),
    ]);
    expect(found.topics).toEqual([]);
    expect(found.types).toHaveLength(1);
    // Same text, but no topic left to match on: one row per exam.
    expect(found.mostMissed.map((row) => [row.topicTitle, row.missedCount])).toEqual([
      [null, 1],
      [null, 1],
    ]);
  });
});

describe('the Weak spots sections', () => {
  const trend = (topicId: string, latestPercent: number): TopicTrend => ({ topicId, title: `Topic ${topicId}`, percents: [latestPercent], latestPercent, firstPercent: latestPercent, tryCount: 1 });
  const TYPE = { type: 'essay', missed: 1, judged: 1, missPercent: 100 } as const;
  const other: MostMissedQuestion = { ...QUESTION, key: 'k2', questionText: 'Another one', source: { attemptId: 'b', missedItemCount: 2 } };
  const content = (found: Partial<WeakSpots>, extra: { topicTitle?: string | null } = {}) =>
    renderHook(() =>
      WeakSpotsContent({
        weakSpots: { attemptCount: 31, missedItemCount: 1, judgedItemCount: 1, missPercent: 100, topics: [], types: [], mostMissed: [], recentScores: { bars: [], averagePercent: null, changePercent: null }, ...found },
        topicTitle: extra.topicTitle ?? null,
        folds: useWeakSpotsFolds(),
        scroll: useKeepFoldInView(),
      }),
    );
  const folds = (tree: unknown) => allNamed(tree, 'WeakSpotsFold').map((fold) => fold.props as { foldKey: string; title: string; preview: string; isOpen: boolean; onToggle: (key: string, isOpen: boolean) => void });

  it('leaves out an empty fold rather than draw an empty card, and no longer ends with the goals link (TODAY replaces it)', () => {
    const tree = content({ types: [TYPE], mostMissed: [QUESTION] }).result;
    expect(folds(tree).map((fold) => fold.foldKey)).toEqual(['types', 'missed']);
    expect(allNamed(tree, 'TopicTrendsSection')).toHaveLength(0);
    expect(allNamed(tree, 'MissedTypesSection')).toHaveLength(1);
    expect(allNamed(tree, 'MostMissedSection')).toHaveLength(1);
    expect(allNamed(tree, 'ProgressEyebrow')[0].props.label).toBe('WEAK SPOTS');
  });

  it('opens with the summary and the folds (Topics open, the rest folded), each with its short preview', () => {
    const tree = content({ topics: [trend('a', 62), trend('b', 80)], types: [TYPE], mostMissed: [QUESTION, other] }).result;
    expect(folds(tree).map(({ title, preview, isOpen }) => [title, preview, isOpen])).toEqual([
      ['Topics', '2 topics, weakest first', true],
      ['Question types', '1 type, most missed first', false],
      ['Most missed', '2 questions in 2 exams', false],
    ]);
  });

  it('gives the summary the weakest topic, the worst type and the totals of the window', () => {
    const tree = content({ topics: [trend('a', 62), trend('b', 80)], types: [TYPE], mostMissed: [QUESTION, other] }).result;
    const summary = allNamed(tree, 'WeakSpotsSummary')[0].props as { weakestTopic: TopicTrend; worstType: unknown; missedItemCount: number; judgedItemCount: number };
    expect(summary.weakestTopic.topicId).toBe('a');
    expect(summary.worstType).toBe(TYPE);
    expect(summary).toMatchObject({ missedItemCount: 1, judgedItemCount: 1 });
  });

  it('has no weakest topic in the summary once every topic is deleted, and no Topics fold', () => {
    const tree = content({ types: [TYPE], mostMissed: [QUESTION] }).result;
    expect((allNamed(tree, 'WeakSpotsSummary')[0].props as { weakestTopic: unknown }).weakestTopic).toBeUndefined();
    expect(folds(tree).map((fold) => fold.foldKey)).not.toContain('topics');
  });

  it('keeps each fold open on its own, and the open state through a refresh of the same content', () => {
    const view = content({ topics: [trend('a', 62)], types: [TYPE], mostMissed: [QUESTION] });
    folds(view.result)[0].onToggle('topics', true);
    folds(view.result)[2].onToggle('missed', true);
    expect(folds(view.result).map((fold) => fold.isOpen)).toEqual([true, false, true]);
    view.rerender();
    expect(folds(view.result).map((fold) => fold.isOpen)).toEqual([true, false, true]);
  });

  it('shows five questions to a page, turns the page, and starts again on page 1 once the fold reopens', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ ...QUESTION, key: `k${index}`, source: { ...QUESTION.source, attemptId: `a${index % 2}` } }));
    const view = content({ types: [TYPE], mostMissed: many });
    const shown = () => allNamed(view.result, 'MostMissedSection')[0].props as { groups: Array<{ questions: unknown[] }>; paging: { rangeText: string }; onPageChange: (index: number) => void };
    const shownCount = () => shown().groups.flatMap((group) => group.questions).length;
    expect([shownCount(), shown().paging.rangeText]).toEqual([5, '1–5 of 8']);
    folds(view.result)[1].onToggle('missed', true);
    shown().onPageChange(1);
    expect([shownCount(), shown().paging.rangeText]).toEqual([3, '6–8 of 8']);
    folds(view.result)[1].onToggle('missed', false);
    folds(view.result)[1].onToggle('missed', true);
    expect([shownCount(), shown().paging.rangeText]).toEqual([5, '1–5 of 8']);
  });

  it('turns a topics page without touching the other folds', () => {
    const view = content({ topics: ['a', 'b', 'c', 'd'].map((id) => trend(id, 50)), types: [TYPE], mostMissed: [QUESTION] });
    (allNamed(view.result, 'TopicTrendsSection')[0].props as { onPageChange: (index: number) => void }).onPageChange(1);
    expect(allNamed(view.result, 'TopicTrendsSection')[0].props).toMatchObject({ pageIndex: 1 });
    expect(allNamed(view.result, 'MostMissedSection')[0].props).toMatchObject({ paging: { pageIndex: 0 } });
  });

  it('under a topic filter shows one plain card for the topic, with no Topics fold and no weakest topic in the summary', () => {
    const tree = content({ topics: [trend('a', 62)], types: [TYPE], mostMissed: [QUESTION] }, { topicTitle: 'Topic a' }).result;
    expect(folds(tree).map((fold) => fold.foldKey)).toEqual(['types', 'missed']);
    expect(allNamed(tree, 'TopicTrendRow').map((row) => (row.props as { trend: TopicTrend }).trend.topicId)).toEqual(['a']);
    expect(allNamed(tree, 'TopicTrendsSection')).toHaveLength(0);
    expect((allNamed(tree, 'WeakSpotsSummary')[0].props as { weakestTopic: unknown }).weakestTopic).toBeUndefined();
  });

  it('under a topic filter still gives the summary its worst type and the totals', () => {
    const tree = content({ topics: [trend('a', 62)], types: [TYPE], mostMissed: [QUESTION] }, { topicTitle: 'Topic a' }).result;
    expect(allNamed(tree, 'WeakSpotsSummary')[0].props).toMatchObject({ worstType: TYPE, missedItemCount: 1, judgedItemCount: 1 });
  });

  it('under a topic filter draws no card when the topic has no scored attempt, and keeps the folds', () => {
    const tree = content({ topics: [], types: [TYPE], mostMissed: [QUESTION] }, { topicTitle: 'Topic a' }).result;
    expect(allNamed(tree, 'TopicTrendRow')).toHaveLength(0);
    expect(folds(tree).map((fold) => fold.foldKey)).toEqual(['types', 'missed']);
  });

  it('keeps the Topics fold and the card out at All topics', () => {
    const tree = content({ topics: [trend('a', 62)], types: [TYPE], mostMissed: [QUESTION] }).result;
    expect(allNamed(tree, 'TopicTrendRow')).toHaveLength(0);
    expect(folds(tree).map((fold) => fold.foldKey)).toEqual(['topics', 'types', 'missed']);
  });
});

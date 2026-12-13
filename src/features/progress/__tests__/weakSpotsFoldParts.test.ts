import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MissedTypeRow, MostMissedQuestion, TopicTrend } from '../weakSpots';
import { manilaEpoch } from '@/lib/manilaDay';

/** The parts a Weak spots fold is made of: the fold shell, its pager, the topic and most-missed bodies, the summary and the rows. */

const screen = vi.hoisted(() => ({ fontScale: 1, isReducedMotion: false }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), useWindowDimensions: () => ({ width: 390, height: 844, fontScale: screen.fontScale, scale: 3 }) }));
vi.mock('react-native-reanimated', () => ({ useReducedMotion: () => screen.isReducedMotion }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Collapsible', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/ProgressBar', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, textsIn, callComponent } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { WeakSpotsFold } = await import('../components/WeakSpotsFold');
const { PagerRow } = await import('@/components/PagerRow');
const { describePaging } = await import('@/lib/paging');
const { TopicTrendsSection } = await import('../components/TopicTrendsSection');
const { MissedTypesSection } = await import('../components/MissedTypesSection');
const { MostMissedSection } = await import('../components/MostMissedSection');
const { MostMissedExamGroup } = await import('../components/MostMissedExamGroup');
const { MostMissedRow } = await import('../components/MostMissedRow');
const { WeakSpotsSummary } = await import('../components/WeakSpotsSummary');
const { SummaryFactRow } = await import('../components/SummaryFactRow');
const { MOST_MISSED_INTRO } = await import('../weakSpotsText');
const { groupMostMissedBySourceAttempt } = await import('../mostMissedGroups');

type Props = Record<string, unknown>;
const propsOf = (tree: unknown, name: string) => allNamed(tree, name).map((element) => element.props as Props);

const FINISHED_AT = manilaEpoch(2026, 12, 5, 9);
const NOW = manilaEpoch(2026, 12, 9);
const question = (key: string, overrides: Partial<MostMissedQuestion> = {}): MostMissedQuestion => ({
  key,
  questionText: `What is ${key}?`,
  type: 'multiple',
  topicTitle: 'Algebra basics',
  examName: 'Quiz 2',
  missedCount: 3,
  seenCount: 4,
  lastMissedAt: FINISHED_AT,
  source: { attemptId: 'a', missedItemCount: 5 },
  ...overrides,
});
const trend = (id: string): TopicTrend => ({ topicId: id, title: `Topic ${id}`, percents: [50], latestPercent: 50, firstPercent: 50, tryCount: 1 });
const TYPE: MissedTypeRow = { type: 'truefalse', missed: 7, judged: 20, missPercent: 35 };

beforeEach(() => {
  screen.fontScale = 1;
  screen.isReducedMotion = false;
});
afterEach(() => cleanupHooks());

describe('WeakSpotsFold', () => {
  const bodyOf = (tree: unknown) => propsOf(tree, 'View').find((props) => props.accessibilityElementsHidden !== undefined);
  const fold = (isOpen: boolean, onToggle = vi.fn(), onLayoutTop = vi.fn()) =>
    renderHook(() => WeakSpotsFold({ foldKey: 'topics', title: 'Topics', preview: '6 topics, weakest first', isOpen, onToggle, onLayoutTop, children: 'body' })).result;

  it('is a controlled Collapsible with its title, one-line preview and the 60 pt header', () => {
    expect(propsOf(fold(false), 'Collapsible')[0]).toMatchObject({ title: 'Topics', subtitle: '6 topics, weakest first', open: false, minHeight: 60 });
  });

  it('hides a folded body from a screen reader, and shows an open one', () => {
    const folded = bodyOf(fold(false));
    expect(folded).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
    const open = bodyOf(fold(true));
    expect(open).toMatchObject({ accessibilityElementsHidden: false, importantForAccessibility: 'auto' });
  });

  it('animates, and jumps with reduce motion on', () => {
    expect(propsOf(fold(false), 'Collapsible')[0].animated).toBe(true);
    screen.isReducedMotion = true;
    expect(propsOf(fold(false), 'Collapsible')[0].animated).toBe(false);
  });

  it('reports its key and the next state when the header is tapped', () => {
    const onToggle = vi.fn();
    (propsOf(fold(false, onToggle), 'Collapsible')[0].onToggle as (next: boolean) => void)(true);
    expect(onToggle).toHaveBeenCalledWith('topics', true);
  });

  it('hands the tour target to the Collapsible, so only its header is wrapped and not the body or the card (nit 7)', () => {
    const tree = renderHook(() => WeakSpotsFold({ foldKey: 'missed', title: 'Most missed', preview: 'x', isOpen: false, onToggle: vi.fn(), onLayoutTop: vi.fn(), tourTarget: 'progress.mostMissed', children: 'body' })).result;
    expect(propsOf(tree, 'Collapsible')[0].tourTarget).toBe('progress.mostMissed');
    expect(propsOf(tree, 'TourTarget')).toEqual([]);
    expect(propsOf(fold(false), 'Collapsible')[0].tourTarget).toBeUndefined();
  });

  it('reports where it sits in the scroll content, so a page turn can come back to its header', () => {
    const onLayoutTop = vi.fn();
    const tree = fold(false, vi.fn(), onLayoutTop);
    (propsOf(tree, 'View')[0].onLayout as (event: unknown) => void)({ nativeEvent: { layout: { y: 240 } } });
    expect(onLayoutTop).toHaveBeenCalledWith('topics', 240);
  });
});

describe('PagerRow', () => {
  const row = (total: number, pageIndex: number, onPageChange = vi.fn()) => PagerRow({ paging: describePaging(total, pageIndex, 5), onPageChange });
  const buttons = (tree: unknown) => propsOf(tree, 'PagerButton') as Array<{ label: string; isDisabled: boolean; accessibilityLabel: string; onPress: () => void }>;

  it('is not drawn when everything fits on one page, or there is nothing', () => {
    expect(row(5, 0)).toBeNull();
    expect(row(0, 0)).toBeNull();
  });

  it('shows the range and a Next button that names its page, with Prev greyed out on page 1', () => {
    const tree = row(23, 0);
    expect(textsIn(tree)).toEqual(['1–5 of 23']);
    const [previous, next] = buttons(tree);
    expect(previous).toMatchObject({ label: 'Prev', isDisabled: true, accessibilityLabel: 'Previous page' });
    expect(next).toMatchObject({ label: 'Next', isDisabled: false, accessibilityLabel: 'Next page, page 2 of 5' });
  });

  it('turns to the next and the previous page', () => {
    const onPageChange = vi.fn();
    const [previous, next] = buttons(row(23, 2, onPageChange));
    next.onPress();
    previous.onPress();
    expect(onPageChange.mock.calls).toEqual([[3], [1]]);
  });

  it('greys out Next on the last, partial page', () => {
    const tree = row(23, 4);
    expect(textsIn(tree)).toEqual(['21–23 of 23']);
    expect(buttons(tree).map((button) => button.isDisabled)).toEqual([false, true]);
  });
});

describe('TopicTrendsSection', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(trend);
  const section = (topics: TopicTrend[], pageIndex = 0, onPageChange = vi.fn()) => TopicTrendsSection({ topics, pageIndex, onPageChange });
  const idsOn = (tree: unknown) => propsOf(tree, 'TopicTrendRow').map((props) => (props.trend as TopicTrend).topicId);

  it('shows the weakest three on page 1 with a pager over all seven', () => {
    const tree = section(six);
    expect(idsOn(tree)).toEqual(['a', 'b', 'c']);
    expect((propsOf(tree, 'PagerRow')[0].paging as { rangeText: string }).rangeText).toBe('1–3 of 7');
  });

  it('shows the next three, then the one left on the last page', () => {
    expect(idsOn(section(six, 1))).toEqual(['d', 'e', 'f']);
    expect(idsOn(section(six, 2))).toEqual(['g']);
  });

  it('passes the page change up', () => {
    const onPageChange = vi.fn();
    (propsOf(section(six, 0, onPageChange), 'PagerRow')[0].onPageChange as (index: number) => void)(1);
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('pulls a page past the end back to the last page', () => {
    expect(idsOn(section(six, 9))).toEqual(['g']);
  });

  it('has a pager that is not drawn when the topics fit one page', () => {
    const paging = propsOf(section(six.slice(0, 3)), 'PagerRow')[0].paging as { pageCount: number };
    expect(paging.pageCount).toBe(1);
    expect(PagerRow({ paging: paging as never, onPageChange: vi.fn() })).toBeNull();
  });
});

describe('MissedTypesSection', () => {
  it('shows every type row on one page, so the pager is never drawn', () => {
    const tree = MissedTypesSection({ types: [TYPE, { ...TYPE, type: 'essay' }, { ...TYPE, type: 'multiple' }, { ...TYPE, type: 'identification' }], pageIndex: 0, onPageChange: vi.fn() });
    expect(allNamed(tree, 'MissedTypeRow')).toHaveLength(4);
    expect((propsOf(tree, 'PagerRow')[0].paging as { pageCount: number }).pageCount).toBe(1);
  });
});

describe('MostMissedSection and its exam groups', () => {
  const questions = Array.from({ length: 7 }, (_, index) => question(`q${index}`, { source: { attemptId: index < 5 ? 'a' : 'b', missedItemCount: 5 } }));
  const section = (pageIndex: number, onPageChange = vi.fn()) => {
    const paging = describePaging(questions.length, pageIndex, 5);
    const groups = groupMostMissedBySourceAttempt(questions.slice(paging.offset, paging.offset + 5));
    return MostMissedSection({ groups, paging, onPageChange, now: NOW });
  };

  it('opens with the one-line intro, then each exam on the page as a group, and the pager', () => {
    const tree = section(0);
    expect(textsIn(tree)[0]).toBe(MOST_MISSED_INTRO);
    expect(allNamed(tree, 'MostMissedExamGroup')).toHaveLength(1);
    expect((propsOf(tree, 'PagerRow')[0].paging as { rangeText: string }).rangeText).toBe('1–5 of 7');
  });

  it('shows the last page with the exam that is left', () => {
    const tree = section(1);
    const groups = propsOf(tree, 'MostMissedExamGroup').map((props) => (props.group as { sourceAttemptId: string; questions: unknown[] }));
    expect(groups.map((group) => [group.sourceAttemptId, group.questions.length])).toEqual([['b', 2]]);
  });

  it('shows a group header with its exam, miss count and date, and its rows, with no retake', () => {
    const [group] = groupMostMissedBySourceAttempt(questions.slice(0, 2));
    const tree = MostMissedExamGroup({ group, now: NOW });
    expect(textsIn(tree)).toContain('Quiz 2');
    expect(textsIn(tree)).toContain('5 missed · taken Dec 5');
    expect(allNamed(tree, 'MostMissedRow')).toHaveLength(2);
    expect(allNamed(tree, 'Button')).toHaveLength(0);
  });

  it('makes the header a labelled button, with a chevron, that pushes the results of that attempt', () => {
    const [group] = groupMostMissedBySourceAttempt(questions.slice(0, 2));
    const tree = MostMissedExamGroup({ group, now: NOW });
    const [open] = allNamed(tree, 'Pressable');
    expect(open.props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: "Quiz 2, 5 missed, taken Dec 5. Opens this attempt's review." });
    expect(allNamed(open, 'Icon')[0].props.name).toBe('chevronRight');
    (open.props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/results', params: { id: 'a' } });
  });
});

describe('MostMissedRow', () => {
  const row = (props: Partial<MostMissedQuestion> = {}) => renderHook(() => callComponent(MostMissedRow, { question: question('slope', props) }));
  const pressable = (tree: unknown) => propsOf(tree, 'Pressable')[0] as { accessibilityLabel: string; accessibilityHint: string; accessibilityState: { expanded: boolean }; accessibilityRole: string; onPress: () => void };
  const questionLines = (tree: unknown) => propsOf(tree, 'Text')[0].numberOfLines;

  it('clamps the question to two lines and says how often it was missed', () => {
    const { result } = row();
    expect(questionLines(result)).toBe(2);
    expect(textsIn(result)).toContain('Missed 3 of 4 times · Multiple choice');
    expect(pressable(result)).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'What is slope?. Missed 3 of 4 times. Multiple choice.',
      accessibilityHint: 'Shows the whole question',
      accessibilityState: { expanded: false },
    });
  });

  it('clamps to three lines at large text', () => {
    screen.fontScale = 1.5;
    expect(questionLines(row().result)).toBe(3);
  });

  it('shows the whole question on a tap and clamps it again on the next', () => {
    const hook = row();
    pressable(hook.result).onPress();
    expect(questionLines(hook.result)).toBeUndefined();
    expect(pressable(hook.result)).toMatchObject({ accessibilityHint: 'Shows fewer lines', accessibilityState: { expanded: true } });
    pressable(hook.result).onPress();
    expect(questionLines(hook.result)).toBe(2);
  });
});

describe('WeakSpotsSummary', () => {
  const summary = (weakestTopic: TopicTrend | undefined) => WeakSpotsSummary({ weakestTopic, worstType: TYPE, missedItemCount: 12, judgedItemCount: 40, missPercent: 30 });

  it('leads with the weakest topic and the type missed most, then the total, as spoken facts', () => {
    const facts = propsOf(summary(trend('a')), 'SummaryFactRow');
    expect(facts.map((fact) => fact.label)).toEqual(['WEAKEST TOPIC', 'TYPE MISSED MOST', 'TOTAL MISSED']);
    expect(facts.map((fact) => fact.accessibilityLabel)).toEqual(['Weakest topic: Topic a, latest 50 percent', 'Question type missed most: True or false, 35 percent missed, 7 of 20', 'Total missed: 12 of 40, 30 percent missed']);
    expect(facts[1]).toMatchObject({ name: 'True or false', percentText: '35%', detail: '7 of 20 missed' });
    expect(facts[2]).toMatchObject({ name: '12 of 40 missed', percentText: '30%' });
  });

  it('leaves the topic fact out when no topic has a score', () => {
    expect(propsOf(summary(undefined), 'SummaryFactRow').map((fact) => fact.label)).toEqual(['TYPE MISSED MOST', 'TOTAL MISSED']);
  });

  it('draws "<1%" for a total and a type that were missed but round to 0', () => {
    const tree = WeakSpotsSummary({ weakestTopic: undefined, worstType: { ...TYPE, missed: 1, judged: 400, missPercent: 0 }, missedItemCount: 1, judgedItemCount: 400, missPercent: 0 });
    expect(propsOf(tree, 'SummaryFactRow').map((fact) => fact.percentText)).toEqual(['<1%', '<1%']);
  });

  it('offers no retake button', () => {
    expect(allNamed(summary(trend('a')), 'Button')).toHaveLength(0);
  });

  it('puts the percent under the name at large text, and not otherwise', () => {
    const valueStyle = (tree: unknown) => propsOf(tree, 'View')[1].style as unknown[];
    const fact = () => SummaryFactRow({ label: 'L', name: 'N', percentText: '35%', accessibilityLabel: 'A' });
    expect(valueStyle(renderHook(fact).result)).toEqual([expect.anything(), false]);
    screen.fontScale = 1.5;
    expect(valueStyle(renderHook(fact).result)).toEqual([expect.anything(), expect.anything()]);
  });
});

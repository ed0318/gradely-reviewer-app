import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpNextAttempt } from '@/db/repositories/attempts';
import type { HomeNextStep } from '@/features/account/pickHomeNextStep';

/**
 * QA for R-1 and R-2 (docs/specs/reviewer-redesign.md): where one tap on the Next step card goes for each of the six
 * rows, the card's one spoken label, the scheduled row's words, and the progress strip's tap and label.
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: null }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonCorner', () => import('@/testing/componentStubs'));

const { router } = await import('@/testing/expoRouterStub');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { NextStepCard } = await import('../components/NextStepCard');
const { HomeProgressStrip } = await import('../components/HomeProgressStrip');
const { describeNextStep } = await import('../homeNextStepText');

const exam = (status: UpNextAttempt['status'], scheduledAt: number | null = null): UpNextAttempt => ({ attemptId: 'attempt-7', examId: 'exam-3', examName: 'Drill', itemCount: 30, status, scheduledAt });

type CardRoot = { props: { onPress: () => void; accessibilityRole: string; accessibilityLabel: string; children: unknown } };
const drawCard = (step: HomeNextStep, onOpenNewTopic = vi.fn()) => ({ card: callComponent(NextStepCard, { step, onOpenNewTopic }) as CardRoot, onOpenNewTopic });

beforeEach(() => vi.clearAllMocks());
afterEach(() => setFontScale(1));

describe('Next step card: one tap goes to the right place (R-1)', () => {
  it.each(['in_progress', 'ready', 'scheduled'] as const)('an exam that is %s opens the take screen for that attempt', (status) => {
    const { card, onOpenNewTopic } = drawCard({ kind: 'exam', upNext: exam(status, status === 'scheduled' ? Date.UTC(2025, 10, 26, 11, 0) : null) });
    card.props.onPress();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'attempt-7' } });
    expect(onOpenNewTopic).not.toHaveBeenCalled();
  });

  it('a fresh account opens Home\'s New topic dialog and goes nowhere', () => {
    const { card, onOpenNewTopic } = drawCard({ kind: 'firstTopic' });
    card.props.onPress();
    expect(onOpenNewTopic).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('a topic with no questions opens that topic', () => {
    drawCard({ kind: 'addQuestions', topicId: 'numerical', topicTitle: 'Numerical' }).card.props.onPress();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: 'numerical' } });
  });

  it('a topic with questions opens New exam with that topic chosen', () => {
    drawCard({ kind: 'newExam', topicId: 'mid', topicTitle: 'Mid', itemCount: 12 }).card.props.onPress();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/new', params: { topicId: 'mid' } });
  });
});

describe('Next step card: what it shows and says', () => {
  it('is one button whose single label says the state, the name and the action', () => {
    const { card } = drawCard({ kind: 'addQuestions', topicId: 't', topicTitle: 'Numerical' });
    expect(card.props.accessibilityRole).toBe('button');
    expect(card.props.accessibilityLabel).toBe('Add questions: Numerical has no questions yet. Open.');
    expect(textsIn(card)).toEqual(['ADD QUESTIONS', 'Numerical has no questions yet', 'Open']);
    // The card itself is the only Pressable: the navy "button" is a drawn label, not a second stop for a screen reader.
    expect(allNamed(card, 'Pressable')).toHaveLength(1);
  });

  it('row 3 puts the Manila date in the eyebrow and reads it in sentence case', () => {
    // Wed 26 Nov 2025, 7:00 PM in Manila (11:00 UTC); the test phone is in New York.
    const words = describeNextStep({ kind: 'exam', upNext: exam('scheduled', Date.UTC(2025, 10, 26, 11, 0)) });
    expect(words.eyebrow).toMatch(/^UP NEXT · WED, NOV 26 · 7:00\sPM$/);
    expect(words.title).toBe('Drill · 30 items');
    expect(words.button).toBe('Start');
    expect(words.accessibilityLabel).toMatch(/^Up next, Wed, Nov 26, 7:00\sPM: Drill, 30 items\. Start\.$/);
  });

  it('uses the icon of each row: event for an exam, add, topics and exam for the topic rows', () => {
    expect(describeNextStep({ kind: 'exam', upNext: exam('ready') }).icon).toBe('event');
    expect(describeNextStep({ kind: 'firstTopic' }).icon).toBe('add');
    expect(describeNextStep({ kind: 'addQuestions', topicId: 't', topicTitle: 'T' }).icon).toBe('topics');
    expect(describeNextStep({ kind: 'newExam', topicId: 't', topicTitle: 'T', itemCount: 1 }).icon).toBe('exam');
  });

  it('keeps a long Filipino topic name with ñ whole in the words and the label', () => {
    const title = 'Kasaysayan ng Pilipinas: Panahon ng Kastila at ang mga Señor 🇵🇭';
    const words = describeNextStep({ kind: 'newExam', topicId: 't', topicTitle: title, itemCount: 1 });
    expect(words.title).toBe(`New exam from ${title} · 1 item`);
    expect(words.accessibilityLabel).toBe(`Next step: new exam from ${title}, 1 item. New exam.`);
  });

  it('gives the title 2 lines at normal text and no line cap at large text (so the item count stays), and drops the button to its own full line', () => {
    const titleLines = (card: CardRoot) => allNamed(card, 'Text')[1].props.numberOfLines;
    expect(titleLines(drawCard({ kind: 'firstTopic' }).card)).toBe(2);
    setFontScale(2);
    const large = drawCard({ kind: 'firstTopic' }).card;
    expect(titleLines(large)).toBeUndefined();
    expect(allNamed(large, 'Text')[0].props.numberOfLines).toBeUndefined();
    const button = allNamed(large, 'View').find((view) => Array.isArray(view.props.style) && view.props.style.some((part: unknown) => part && typeof part === 'object' && 'alignSelf' in part));
    expect(button).toBeDefined();
  });
});

describe('Home progress strip (R-2)', () => {
  type RowProps = { title: string; subtitle?: string; onPress: () => void; accessibilityLabel: string; showChevron: boolean };
  const rowOf = (input: Parameters<typeof HomeProgressStrip>[0]['input']) => allNamed(callComponent(HomeProgressStrip, { input }), 'Row')[0].props as unknown as RowProps;

  it('opens the Progress tab with one tap (navigate, so the tab is not stacked)', () => {
    rowOf({ todayCount: 3, lastExam: null, isExamsReadFailed: false, streak: null }).onPress();
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/progress');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('reads the score and where the tap goes as one label, and shows a chevron', () => {
    const row = rowOf({ todayCount: 12, lastExam: { lastScore: 24, lastTotalPoints: 30 }, isExamsReadFailed: false, streak: null });
    expect(row).toMatchObject({ title: 'Today · 12 items', subtitle: 'Last score 24/30 (80%)', showChevron: true });
    expect(row.accessibilityLabel).toBe('Today 12 items. Last score 24 out of 30, 80 percent. Opens the Progress tab.');
  });

  it('draws no subtitle line when the exams read failed', () => {
    expect(rowOf({ todayCount: 0, lastExam: null, isExamsReadFailed: true, streak: null })).toMatchObject({ title: 'Today · 0 items', subtitle: undefined });
  });

  it('shows a half-point score as points, not rounded away (7.5 of 10 is 75%)', () => {
    expect(rowOf({ todayCount: 1, lastExam: { lastScore: 7.5, lastTotalPoints: 10 }, isExamsReadFailed: false, streak: null }).subtitle).toBe('Last score 7.5/10 (75%)');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';

/**
 * QA, T16 of docs/specs/reviewer-redesign.md: R-8 (Results' free row when the exam has no topic) and R-9 (New exam's
 * Add questions button on an empty topic) in the cases the build's own tests leave out.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));

const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { ResultsList } = await import('../components/ResultsList');
const { ResultsNextStepRow } = await import('../components/ResultsNextStepRow');
const { buildResultItems } = await import('../resultItems');
const { EmptyExamTopicNotice } = await import('../components/EmptyExamTopicNotice');
const { describeAddQuestionsLabel, shortenTopicTitle } = await import('../addQuestionsLabel');

const question = (position: number): AttemptQuestion => ({
  id: `q${position}`,
  attemptId: 'attempt',
  position,
  type: 'truefalse',
  question: `Question ${position}`,
  point: 1,
  answer: 'true',
  choices: null,
});
const wrong = (position: number): AttemptAnswer => ({ id: `a${position}`, attemptQuestionId: `q${position}`, givenAnswer: 'false', isCorrect: false, isFlagged: false });

const drawList = (topicId: string | null) => {
  const questions = [question(1), question(2)];
  const items = buildResultItems(questions, questions.map((_, index) => wrong(index + 1)));
  return renderHook(() => ResultsList({ topicId, items, reviewCount: 2, totalCount: 2, showAll: false, onToggleShowAll: vi.fn(), onMark: vi.fn() })).result;
};
const headerOf = (tree: unknown) => (allNamed(tree, 'FlashList')[0].props as { ListHeaderComponent: unknown }).ListHeaderComponent;

/** A lone half of a surrogate pair: a broken character on screen. */
const BROKEN_CHARACTER = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

afterEach(() => {
  cleanupHooks();
  vi.clearAllMocks();
});

describe('Results when the exam has no topic (R-8, the topic was deleted)', () => {
  it('hands null to the free row, which draws nothing, while the review heading still shows', () => {
    const header = headerOf(drawList(null));
    const row = allNamed(header, 'ResultsNextStepRow')[0];
    expect(row.props.topicId).toBeNull();
    expect(callComponent(ResultsNextStepRow, { topicId: null })).toBeNull();
    expect(allNamed(header, 'ReviewListHeading')).toHaveLength(1);
  });

  it('puts the free row above the review heading when there is a topic', () => {
    const header = headerOf(drawList('topic-1')) as { props: { children: Array<{ type: { name?: string } }> } };
    expect(header.props.children.map((child) => child.type.name)).toEqual(['ResultsNextStepRow', 'ReviewListHeading']);
  });

  it('each tap goes once, to the same topic, and neither button charges or names a price', () => {
    const [flashcards, progress] = allNamed(callComponent(ResultsNextStepRow, { topicId: 'topic-ñ' }), 'Button');
    (flashcards.props.onPress as () => void)();
    (progress.props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(router.push).mock.calls[0][0]).toMatchObject({ params: { id: 'topic-ñ' } });
    expect(vi.mocked(router.navigate).mock.calls[0][0]).toMatchObject({ params: { topicId: 'topic-ñ' } });
    for (const button of [flashcards, progress]) expect(String(button.props.label)).not.toMatch(/point|₱|retake/i);
  });
});

describe('New exam on an empty topic (R-9)', () => {
  it('names the chosen topic, ñ and all, and opens that topic in place of New exam', () => {
    const tree = callComponent(EmptyExamTopicNotice, { topicId: 'topic-9', topicTitle: 'Kasaysayan ñ' });
    const button = allNamed(tree, 'Button')[0];
    expect(button.props.label).toBe('Add questions to Kasaysayan ñ');
    (button.props.onPress as () => void)();
    (button.props.onPress as () => void)();
    // replace, never push: Back from the topic must not land on a form that can not be sent.
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: 'topic-9' } });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('trims spaces around a name before measuring it', () => {
    expect(shortenTopicTitle('   Biology   ')).toBe('Biology');
    expect(describeAddQuestionsLabel('  Biology ')).toBe('Add questions to Biology');
  });

  it('shortens a name of 25 characters, and keeps one of exactly 24', () => {
    expect(shortenTopicTitle('a'.repeat(25))).toHaveLength(24);
    expect(shortenTopicTitle('a'.repeat(24))).toBe('a'.repeat(24));
  });

  // FINDING (minor): shortenTopicTitle cuts by UTF-16 code unit, so an emoji at the cut is split in half.
  it('never splits an emoji at the cut', () => {
    // 11 letters then emoji: the head keeps 12 code units, which ends inside the first 📚.
    const title = 'Kasaysayan 📚📚 ng Pilipinas at Asya';
    const short = shortenTopicTitle(title);
    expect(short).toContain('…');
    expect(short).not.toMatch(BROKEN_CHARACTER);
  });
});

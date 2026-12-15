import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';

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
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { buildResultItems } = await import('../resultItems');
const { ResultsList } = await import('../components/ResultsList');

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

type ListProps = { data: Array<{ id: string; number: number }>; onEndReached: () => void; onEndReachedThreshold: number };
const drawList = (count: number, showAll = false) => {
  const questions = Array.from({ length: count }, (_, index) => question(index + 1));
  const items = buildResultItems(questions, questions.map((_, index) => wrong(index + 1)));
  return renderHook(() => ResultsList({ topicId: 'topic', items, reviewCount: count, totalCount: count, showAll, onToggleShowAll: vi.fn(), onMark: vi.fn() }));
};
const listOf = (tree: unknown) => allNamed(tree, 'FlashList')[0].props as unknown as ListProps;

afterEach(() => cleanupHooks());

describe('Results list reveals ten at a time', () => {
  it('hands the list the first ten, with the exams list end threshold', () => {
    const hook = drawList(25);
    const list = listOf(hook.result);
    expect(list.data).toHaveLength(10);
    expect(list.onEndReachedThreshold).toBe(1.5);
  });

  it('adds ten on reaching the end, and keeps the exam\'s own numbers (the 11th is 11)', () => {
    const hook = drawList(25);
    listOf(hook.result).onEndReached();
    const { data } = listOf(hook.result);
    expect(data).toHaveLength(20);
    expect(data[10].number).toBe(11);
  });

  it('draws a short exam whole', () => {
    expect(listOf(drawList(6).result).data).toHaveLength(6);
  });

  it('puts the free next-step row in the list header (it scrolls with the list), handed the exam\'s topic', () => {
    const header = (listOf(drawList(3).result) as unknown as { ListHeaderComponent: unknown }).ListHeaderComponent;
    expect(allNamed(header, 'ResultsNextStepRow')[0].props.topicId).toBe('topic');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** R-8 (docs/specs/reviewer-redesign.md): Results' free next-step row, its words, where each tap goes, and when it hides. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { router } = await import('@/testing/expoRouterStub');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { ResultsNextStepRow } = await import('../components/ResultsNextStepRow');

type ButtonProps = { label: string; variant: string; onPress: () => void; accessibilityLabel: string; accessibilityHint: string };
const draw = (topicId: string | null) => callComponent(ResultsNextStepRow, { topicId });
const buttons = (tree: unknown) => allNamed(tree, 'Button').map((element) => element.props as unknown as ButtonProps);

beforeEach(() => vi.clearAllMocks());
afterEach(() => setFontScale(1));

describe('Results free next-step row (R-8)', () => {
  it('draws two outline buttons with the spec words, labels and hints', () => {
    const [flashcards, progress] = buttons(draw('topic-1'));
    expect(flashcards).toMatchObject({ label: 'Flashcards', variant: 'outline', accessibilityLabel: 'Study this topic with flashcards. Free.', accessibilityHint: 'Opens the flashcards' });
    expect(progress).toMatchObject({ label: 'Progress', variant: 'outline', accessibilityLabel: 'See progress for this topic', accessibilityHint: 'Opens the Progress tab' });
  });

  it('Flashcards opens that topic\'s flashcards so Back says Results', () => {
    buttons(draw('topic-1'))[0].onPress();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 'topic-1', from: 'results' } });
  });

  it('Progress opens the Progress tab with that topic chosen, without stacking the tab', () => {
    buttons(draw('topic-1'))[1].onPress();
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/(tabs)/progress', params: { topicId: 'topic-1' } });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('wraps the row in the results.next tour target', () => {
    expect(allNamed(draw('topic-1'), 'TourTarget').map((element) => element.props.id)).toEqual(['results.next']);
  });

  it('draws nothing when the exam has no topic (deleted), so no gap is left', () => {
    expect(draw(null)).toBeNull();
  });

  it('stacks the buttons full width at large text and shares the row at normal size', () => {
    const style = (tree: unknown) => (allNamed(tree, 'View')[0].props.style as unknown[]).flat().filter(Boolean);
    expect(style(draw('t'))).toHaveLength(1);
    expect(buttons(draw('t')).length).toBe(2);
    setFontScale(2);
    expect(style(draw('t'))).toHaveLength(2);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What a screen reader says for the flashcards header Back (AC5, AC14), and where it goes (AC8). The route hands
 * `PushedScreenHeader` the label "Exam" or "Topic"; `BackBar` turns it into the spoken label and the press. Checked in
 * every theme the spec names, since a seasonal build draws the bar differently.
 */

const fakes = vi.hoisted(() => ({ theme: 'classic' as string, insideBlock: true }));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  ...(await import('@/testing/hookHarness')).harnessHooks,
  useContext: () => fakes.insideBlock,
}));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasons', () => ({
  get ACTIVE_THEME() {
    return fakes.theme;
  },
}));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/InSeasonHeaderContext', () => ({ InSeasonHeaderContext: {} }));
vi.mock('@/components/season/SeasonHeaderBackdrop', () => ({ SeasonHeaderBackdrop: Object.assign(() => null, { displayName: 'SeasonHeaderBackdrop' }) }));
vi.mock('@/components/season/SeasonBand', () => ({ SEASON_BAND_HEIGHT: 88, useSeasonBandShown: () => true }));
vi.mock('@/components/season/useHeaderStatusBar', () => ({ useHeaderStatusBar: () => undefined }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { BackBar } = await import('@/components/BackBar');

type Props = Record<string, unknown>;
const backOf = (label: string) => {
  const tree = renderHook(() => callComponent(BackBar, { label })).result;
  return { tree, pressable: allNamed(tree, 'Pressable')[0].props as Props };
};

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(router.canGoBack).mockReturnValue(true);
  fakes.theme = 'classic';
  fakes.insideBlock = true;
});

describe('the flashcards header Back, as spoken and pressed', () => {
  it.each(['classic', 'movingup', 'christmas'])('in the %s theme, opened from the exam it shows "Exam" and says "Back to Exam"', (theme) => {
    fakes.theme = theme;
    const { tree, pressable } = backOf('Exam');
    expect(pressable).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Back to Exam' });
    expect(textsIn(tree)).toEqual(['Exam']);
  });

  it('opened from the topic it still says "Back to Topic"', () => {
    expect(backOf('Topic').pressable.accessibilityLabel).toBe('Back to Topic');
  });

  it('a press goes back one screen, to the exam detail below, and replaces nothing', () => {
    (backOf('Exam').pressable.onPress as () => void)();
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('the Back target is at least 40 high with a 10 hit slop (past 44 pt), and its label is one line that can shrink', () => {
    const { tree, pressable } = backOf('Exam');
    expect(pressable.hitSlop).toBe(10);
    const style = (pressable.style as (state: { pressed: boolean }) => Props[])({ pressed: false });
    expect(style[0]).toMatchObject({ minHeight: 40, flexShrink: 1 });
    expect((allNamed(tree, 'Text')[0].props as Props).numberOfLines).toBe(1);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UpNextAttempt } from '@/db/repositories/attempts';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: false }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonCorner', () => import('@/testing/componentStubs'));

const { cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { UpNextCard } = await import('../components/UpNextCard');

const upNext = (status: UpNextAttempt['status']): UpNextAttempt => ({ attemptId: 'a1', examName: 'Drill', itemCount: 30, status, scheduledAt: null }) as UpNextAttempt;

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});

describe('UpNextCard button word', () => {
  it('says Continue for an exam begun (one word with the exam detail), not Resume', () => {
    const tree = callComponent(UpNextCard, { upNext: upNext('in_progress') });
    expect(textsIn(tree)).toContain('Continue');
    expect(textsIn(tree)).not.toContain('Resume');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('IN PROGRESS: Drill, 30 items. Continue');
  });

  it('says Start for an exam not begun, and still goes straight to the take screen', () => {
    const tree = callComponent(UpNextCard, { upNext: upNext('ready') });
    expect(textsIn(tree)).toContain('Start');
    (allNamed(tree, 'Pressable')[0].props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
  });
});

describe('UpNextCard at large text', () => {
  const pressableOf = (tree: unknown) => allNamed(tree, 'Pressable')[0];
  const styleOf = (tree: unknown) => (pressableOf(tree).props.style as (state: { pressed: boolean }) => Array<Record<string, unknown>>)({ pressed: false });
  const texts = (tree: unknown) => allNamed(tree, 'Text').map((text) => ({ words: textsIn(text)[0], lines: text.props.numberOfLines }));

  it('at normal size is one row: icon, words and button are the card\'s own children, the title is one line', () => {
    setFontScale(1);
    const tree = callComponent(UpNextCard, { upNext: upNext('in_progress') });
    expect(styleOf(tree)).not.toContainEqual({ flexDirection: 'column', alignItems: 'stretch' });
    expect(allNamed(tree, 'View').map((view) => view.props.style)).not.toContainEqual({ flexDirection: 'row', alignItems: 'center', gap: 10 });
    expect(texts(tree)).toEqual([
      { words: 'IN PROGRESS', lines: undefined },
      { words: 'Drill · 30 items', lines: 1 },
      { words: 'Continue', lines: 1 },
    ]);
  });

  it('at 2.0 stacks the card in a column: icon and words on top, the button full width, three lines for the words', () => {
    setFontScale(2);
    const tree = callComponent(UpNextCard, { upNext: upNext('in_progress') });
    expect(styleOf(tree)).toContainEqual({ flexDirection: 'column', alignItems: 'stretch' });
    const views = allNamed(tree, 'View');
    const head = views.find((view) => allNamed(view, 'Icon').length === 1 && allNamed(view, 'Text').length === 2);
    expect(head?.props.style).toMatchObject({ flexDirection: 'row' });
    const button = views.find((view) => textsIn(view).join() === 'Continue' && allNamed(view, 'Text').length === 1);
    expect(button?.props.style).toContainEqual({ alignSelf: 'stretch' });
    expect(texts(tree)).toEqual([
      { words: 'IN PROGRESS', lines: 3 },
      { words: 'Drill · 30 items', lines: 3 },
      { words: 'Continue', lines: 1 },
    ]);
    expect(allNamed(tree, 'Text')[2].props.maxFontSizeMultiplier).toBe(2);
  });
});

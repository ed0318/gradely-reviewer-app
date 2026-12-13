import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * U-1 / U-2: the real footer gap per platform (iOS 26, Android 12), the floating offset each phone ends up with, and
 * the two floating elements on the topic screen taking their bottom from `useFloatingBottom` instead of a number.
 */

const platform = vi.hoisted(() => ({ OS: 'android' as 'android' | 'ios' }));
vi.mock('react-native', async () => ({
  ...(await import('@/testing/reactNativeStub')),
  Platform: {
    get OS() {
      return platform.OS;
    },
    select: <T>(options: { android?: T; ios?: T; default?: T }) => (platform.OS === 'ios' ? options.ios : options.android) ?? options.default,
  },
}));

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('@/layout/useFloatingBottom');
});

async function realFooterGap(os: 'android' | 'ios'): Promise<number> {
  platform.OS = os;
  vi.resetModules();
  const { space } = await import('@/theme/theme');
  return space.footerBottom;
}

describe('space.footerBottom on each platform (real theme)', () => {
  it('is 26 on iOS, where nothing adds the home-indicator inset', async () => {
    expect(await realFooterGap('ios')).toBe(26);
  });

  it('is 12 on Android, where Screen adds the navigation-bar inset', async () => {
    expect(await realFooterGap('android')).toBe(12);
  });
});

describe('the floating offset each phone gets', () => {
  it('Android 3-button (48 inset): 68, fully above the bar; gesture strip (24): 44; iPhone (0 + 26): 34, the indicator zone', async () => {
    vi.doMock('@/layout/useLayout', () => ({ useSystemInsets: () => ({ top: 0, bottom: 0 }) }));
    const { floatingBottomOffset } = await import('../useFloatingBottom');
    vi.doUnmock('@/layout/useLayout');
    expect(floatingBottomOffset(48, await realFooterGap('android'))).toBe(68);
    expect(floatingBottomOffset(24, await realFooterGap('android'))).toBe(44);
    expect(floatingBottomOffset(0, await realFooterGap('ios'))).toBe(34);
    // Always clears the system bar by at least the footer gap, whatever the inset.
    for (const inset of [0, 16, 24, 48, 64]) expect(floatingBottomOffset(inset, 12) - inset).toBeGreaterThanOrEqual(12);
  });
});

describe('Add question and the Undo toast take their bottom from useFloatingBottom', () => {
  const styleBottoms = (style: unknown): unknown[] => (Array.isArray(style) ? style.flatMap(styleBottoms) : style && typeof style === 'object' && 'bottom' in style ? [(style as { bottom: unknown }).bottom] : []);

  async function load() {
    vi.resetModules();
    vi.doMock('@/layout/useFloatingBottom', () => ({ useFloatingBottom: () => 77 }));
    vi.doMock('@/theme/theme', () => import('@/testing/themeStub'));
    vi.doMock('@/components/Icon', () => import('@/testing/componentStubs'));
    vi.doMock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
    vi.doMock('react-native-reanimated', () => ({
      default: { View: Object.assign(() => null, { displayName: 'AnimatedView' }) },
      FadeInDown: { duration: () => ({}) },
      FadeOutDown: { duration: () => ({}) },
    }));
    const { allNamed, callComponent } = await import('@/testing/elementTree');
    const { AddQuestionButton } = await import('@/features/questions/components/AddQuestionButton');
    const { QuestionUndoToast } = await import('@/features/questions/components/QuestionUndoToast');
    return { allNamed, callComponent, AddQuestionButton, QuestionUndoToast };
  }

  it('Add question: the tour wrapper floats at the hook value, with no fixed bottom number left', async () => {
    const { allNamed, callComponent, AddQuestionButton } = await load();
    const target = allNamed(callComponent(AddQuestionButton, { onPress: vi.fn(), isBusy: false }), 'TourTarget')[0];
    expect(target.props.id).toBe('topic.addQuestion');
    expect(styleBottoms(target.props.style)).toEqual([77]);
  });

  it('Undo toast: floats at the hook value, with no fixed bottom number left', async () => {
    const { allNamed, callComponent, QuestionUndoToast } = await load();
    const toast = allNamed(callComponent(QuestionUndoToast, { number: 2, onUndo: vi.fn() }), 'AnimatedView')[0];
    expect(styleBottoms(toast.props.style)).toEqual([77]);
  });
});

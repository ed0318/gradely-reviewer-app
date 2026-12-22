import { afterEach, describe, expect, it, vi } from 'vitest';

/** QA (T5, AC14): the grade picker drawn through the real `Segmented`, at normal and at the largest text size. Widths are a device step. */
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3, useLayout: () => ({ tablet: false }) }));

const { allNamed, callComponent, textOf } = await import('@/testing/elementTree');
const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { Segmented } = await import('@/components/Segmented');
const { TemplateGradePicker } = await import('../components/TemplateGradePicker');

type Slop = { top: number; bottom: number };
type Style = Record<string, unknown>;
const flatten = (style: unknown): Style => (Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : ((style || {}) as Style));

afterEach(() => {
  setFontScale(1);
  cleanupHooks();
});

describe.each([1, 3.1])('the grade options at text size x%s', (scale) => {
  const drawSegments = (grade: 8 | null, onChoose = vi.fn()) => {
    setFontScale(scale);
    const picker = renderHook(() => callComponent(TemplateGradePicker, { grades: [7, 8, 9, 10, 11, 12], grade, onChoose })).result;
    return renderHook(() => callComponent(Segmented, allNamed(picker, 'Segmented')[0].props)).result;
  };

  it('stay in one row, are at least 44 tall to the touch, and speak the grade with exactly one selected', () => {
    const track = drawSegments(8);
    expect(flatten((track as { props: { style: unknown } }).props.style).flexWrap).toBeUndefined();
    const options = allNamed(track, 'Pressable');
    expect(options.map((option) => textOf(option.props.children))).toEqual(['All', '7', '8', '9', '10', '11', '12']);
    expect(options.map((option) => option.props.accessibilityLabel)).toEqual(['All grades', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']);
    for (const option of options) {
      const slop = option.props.hitSlop as Slop;
      const style = flatten((option.props.style as (state: { pressed: boolean }) => unknown)({ pressed: false }));
      expect((style.minHeight as number) + slop.top + slop.bottom).toBeGreaterThanOrEqual(44);
      expect(option.props.accessibilityRole).toBe('radio');
    }
    expect(options.filter((option) => (option.props.accessibilityState as { selected: boolean }).selected).map((option) => option.props.accessibilityLabel)).toEqual(['Grade 8']);
  });

  it('a tap on Grade 12 picks 12 (not 1 or 2), and a tap on All picks no grade', () => {
    const onChoose = vi.fn();
    const options = allNamed(drawSegments(null, onChoose), 'Pressable');
    (options[6].props.onPress as () => void)();
    (options[0].props.onPress as () => void)();
    expect(onChoose.mock.calls).toEqual([[12], [null]]);
  });
});

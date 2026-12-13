import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The large-text reflow of the header (eyebrow on its own line, points pill that grows) and the Segmented
 * grid. At font scale 1 the structure is what it was; at 2 it wraps. `useWindowDimensions` is the stub's, set by `setFontScale`.
 */
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3, useLayout: () => ({ tablet: false }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 1250 }) }));
vi.mock('@/lib/pointUnits', () => ({ formatPoints: (units: number) => String(units / 100), formatPointsWithUnit: (units: number) => `${units / 100} points` }));
vi.mock('../AccountButton', () => ({ AccountButton: Object.assign(() => null, { displayName: 'AccountButton' }) }));
vi.mock('../BellButton', () => ({ BellButton: Object.assign(() => null, { displayName: 'BellButton' }) }));
vi.mock('../PointsButton', () => ({ PointsButton: Object.assign(() => null, { displayName: 'PointsButton' }) }));
vi.mock('../season/OnHeaderContext', () => ({ OnHeaderContext: { Provider: Object.assign(() => null, { displayName: 'OnHeaderProvider' }) } }));
vi.mock('../season/SeasonHeaderBackdrop', () => ({ SeasonHeaderBackdrop: Object.assign(() => null, { displayName: 'SeasonHeaderBackdrop' }) }));
vi.mock('../season/SeasonBand', () => ({ useSeasonBandShown: () => false }));
vi.mock('../season/useHeaderStatusBar', () => ({ useHeaderStatusBar: () => undefined }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { setFontScale } = await import('@/testing/reactNativeStub');
const { ScreenHeader } = await import('../ScreenHeader');
const { Segmented } = await import('../Segmented');
const pointsButton = await vi.importActual<typeof import('../PointsButton')>('../PointsButton');

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});

const draw = (component: unknown, props: Record<string, unknown>) => renderHook(() => callComponent(component, props)).result;
const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...(Array.isArray(style) ? style.flat(Infinity) : [style]).filter(Boolean));

describe('PointsButton', () => {
  it('is a pill that grows with the text, never a fixed height, and keeps its amount to one line up to twice normal size', () => {
    const tree = draw(pointsButton.PointsButton, {});
    const pill = allNamed(tree, 'Pressable')[0];
    const pillStyle = flat((pill.props.style as (state: { pressed: boolean }) => unknown)({ pressed: false }));
    expect(pillStyle).toMatchObject({ minHeight: 32, paddingVertical: 4, flexShrink: 0, alignSelf: 'center' });
    expect(pillStyle).not.toHaveProperty('height');
    const amount = allNamed(tree, 'Text')[0];
    expect(amount.props).toMatchObject({ numberOfLines: 1, maxFontSizeMultiplier: 2 });
    expect(pill.props.accessibilityLabel).toBe('12.5 points');
  });
});

describe('ScreenHeader eyebrow', () => {
  const eyebrowOf = (tree: unknown) => allNamed(tree, 'Text')[0];
  const topOf = (tree: unknown) => allNamed(tree, 'View')[1];

  it('at normal size is one shrinking line beside the pill and picture', () => {
    const tree = draw(ScreenHeader, { eyebrow: 'WEDNESDAY, DEC 12', title: 'Hello' });
    expect(eyebrowOf(tree).props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
    expect(flat(eyebrowOf(tree).props.style)).toMatchObject({ flex: 1, minWidth: 0 });
    expect(flat(topOf(tree).props.style)).not.toHaveProperty('flexWrap');
    expect(textsIn(tree)[0]).toBe('WEDNESDAY, DEC 12');
  });

  it('at 2.0 is up to two lines of its own, full size, with the pill and picture wrapped under it at the right', () => {
    setFontScale(2);
    const tree = draw(ScreenHeader, { eyebrow: 'WEDNESDAY, DEC 12', title: 'Hello' });
    expect(eyebrowOf(tree).props).toMatchObject({ numberOfLines: 2, adjustsFontSizeToFit: false });
    expect(flat(eyebrowOf(tree).props.style)).toMatchObject({ flexBasis: '100%', flexGrow: 0 });
    expect(flat(topOf(tree).props.style)).toMatchObject({ flexWrap: 'wrap', justifyContent: 'flex-end' });
  });
});

describe('ScreenHeader right side (AC-A3)', () => {
  it('holds the points pill, the bell and the picture in that order, and the pill and bell never shrink away', () => {
    for (const scale of [1, 2]) {
      setFontScale(scale);
      const tree = draw(ScreenHeader, { eyebrow: 'WEDNESDAY, DEC 12', title: 'Hello' });
      const names = ['PointsButton', 'BellButton', 'AccountButton'].flatMap((name) => allNamed(tree, name));
      expect(names.map((element) => (element.type as { displayName?: string }).displayName)).toEqual(['PointsButton', 'BellButton', 'AccountButton']);
    }
  });
});

describe('Segmented wrapAtLargeText', () => {
  const OPTIONS = ['All', 'Not started', 'In progress', 'Finished'].map((label) => ({ key: label, label }));
  const props = (extra: Record<string, unknown> = {}) => ({ options: OPTIONS, value: 'All', onChange: vi.fn(), ...extra });
  const trackOf = (tree: unknown) => flat(allNamed(tree, 'View')[0].props.style);
  const segmentsOf = (tree: unknown) => allNamed(tree, 'Pressable');
  const segStyle = (segment: { props: Record<string, unknown> }) => flat((segment.props.style as (state: { pressed: boolean }) => unknown)({ pressed: false }));
  const labelsOf = (tree: unknown) => allNamed(tree, 'Text');

  it('at 1.0 is one row of four whether or not the prop is set: no wrap, one-line labels', () => {
    for (const extra of [{}, { wrapAtLargeText: true }]) {
      const tree = draw(Segmented, props(extra));
      expect(trackOf(tree)).not.toHaveProperty('flexWrap');
      expect(segStyle(segmentsOf(tree)[1])).not.toHaveProperty('flexBasis');
      expect(labelsOf(tree)[1].props.numberOfLines).toBe(1);
      expect(segmentsOf(tree)[1].props.hitSlop).toEqual({ top: 6, bottom: 6 });
    }
  });

  it('at 2.0 without the prop stays one row, as every other caller', () => {
    setFontScale(2);
    const tree = draw(Segmented, props());
    expect(trackOf(tree)).not.toHaveProperty('flexWrap');
    expect(labelsOf(tree)[1].props.numberOfLines).toBe(1);
  });

  it('at 2.0 with the prop is a 2 x 2 grid of 44pt segments with labels that wrap by word at full size', () => {
    setFontScale(2);
    const tree = draw(Segmented, props({ wrapAtLargeText: true }));
    expect(trackOf(tree)).toMatchObject({ flexWrap: 'wrap' });
    for (const segment of segmentsOf(tree)) {
      expect(segStyle(segment)).toMatchObject({ flexBasis: '50%', flexGrow: 0, flexShrink: 0, minHeight: 44, paddingVertical: 8 });
      expect(segment.props.hitSlop).toBeUndefined();
    }
    for (const label of labelsOf(tree)) {
      expect(label.props).toMatchObject({ numberOfLines: 2, adjustsFontSizeToFit: false, maxFontSizeMultiplier: 2 });
      expect(flat(label.props.style)).toMatchObject({ textAlign: 'center' });
    }
  });

  it('keeps the label remade when the selection moves, so Android measures it afresh', () => {
    setFontScale(2);
    const keys = (value: string) => labelsOf(draw(Segmented, props({ wrapAtLargeText: true, value }))).map((label) => (label as unknown as { key: string }).key);
    expect(keys('All')).toEqual(['on', 'off', 'off', 'off']);
    expect(keys('Finished')).toEqual(['off', 'off', 'off', 'on']);
  });
});

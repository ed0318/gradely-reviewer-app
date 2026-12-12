import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

/**
 * Finance, 12 Dec: "0.25 point" was still written in places. Any amount that is not exactly 1 takes the plural
 * ("0.25 points", "0 points"); only 1 is "1 point". Covers the screens that wrote the rate or a balance by hand.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-notifications', () => ({}));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/layout/useIsLargeText', () => ({ useIsLargeText: () => false }));
vi.mock('../components/StepperField', () => ({ StepperField: Object.assign(() => null, { displayName: 'StepperField' }) }));
vi.mock('../send/useFocusHeadingOnMount', () => ({ useFocusHeadingOnMount: () => ({ current: null }) }));
vi.mock('@/notifications/notificationChannels', () => ({ LOW_POINTS_CHANNEL: 'low', setUpNotificationChannels: vi.fn() }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn() }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { NewExamCard } = await import('@/features/exams/components/NewExamCard');
const { ItemsCalculator } = await import('../components/ItemsCalculator');
const { SendDoneStep } = await import('../send/components/SendDoneStep');
const { describeLowPointsAlert } = await import('@/notifications/lowPointsNotification');
const { GUIDE_PARTS } = await import('@/features/guide/guideParts');
const { TOUR_STEPS } = await import('@/features/tour/steps');

describe('the 0.25-point rate, written with its word', () => {
  it('reads "0.25 points per item" on the Home New exam card, in the label too', () => {
    const tree = callComponent(NewExamCard, {});
    expect(textsIn(tree)).toContain('0.25 points per item');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('New exam, 0.25 points per item');
  });

  it('reads "1 item = 0.25 points" in the cost calculator', () => {
    const tree = callComponent(ItemsCalculator, { itemsText: '1', pointsForItems: '0.25', packPoints: null, itemsInPack: 0, onChangeItemsText: vi.fn(), onStep: vi.fn() });
    expect(textsIn(tree).join('')).toContain('1 item = 0.25 points');
    expect(allNamed(tree, 'View').find((view) => view.props.accessibilityLiveRegion)?.props.accessibilityLabel).toBe('0.25 points');
  });

  it('reads "1 item = 0.25 points" under the Points actions (source check: the list needs the tour store to render)', () => {
    expect(readFileSync(join(process.cwd(), 'src/features/points/components/PointsActionList.tsx'), 'utf8')).toContain('1 item = 0.25 points.');
  });

  it('reads "0.25 points" in the low-points alert', () => {
    expect(describeLowPointsAlert(2).body).toBe('You have 0.5 points left. 1 exam item costs 0.25 points.');
    expect(describeLowPointsAlert(4).body).toBe('You have 1 point left. 1 exam item costs 0.25 points.');
  });
});

describe('what is left after sending', () => {
  const left = (balanceUnits: number) => {
    const state = { sent: { points: 1, balanceUnits, recipient: { displayName: 'Ana' } } } as never;
    return textsIn(callComponent(SendDoneStep, { state })).join('');
  };

  it('is "point" only for exactly 1; 0.25, 0.5, 0.75, 0 and more are "points"', () => {
    expect(left(4)).toContain('1 point left.');
    for (const [units, text] of [[1, '0.25 points'], [2, '0.5 points'], [3, '0.75 points'], [0, '0 points'], [5, '1.25 points'], [30, '7.5 points']] as const) {
      expect(left(units)).toContain(`${text} left.`);
    }
  });
});

describe('the guide and the tour', () => {
  const guideText = JSON.stringify(GUIDE_PARTS);
  const tourText = JSON.stringify(TOUR_STEPS);

  it('write the item price as "0.25 points"', () => {
    expect(guideText).toContain('0.25 points');
    expect(tourText).toContain('0.25 points');
  });
});

describe('no screen writes a fractional amount with the singular', () => {
  const sourceFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
      return /\.tsx?$/.test(name) ? [path] : [];
    });

  it('has no "0.25 point" without the s, and no "} point" after a formatted amount, in src or app', () => {
    const roots = [join(process.cwd(), 'src'), join(process.cwd(), 'app')];
    const offenders = roots.flatMap(sourceFiles).filter((file) => /0\.25 point(?!s)\b|format(?:Points|Whole)\([^)]*\)\}? point\b/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { PointTransaction } from '@/api/points';

/**
 * Android device pass, 12 Dec: the New exam button read "1 points". "Point" is for exactly 1 and "points" for every
 * other amount (0.25 points, 1.25 points); every screen that writes an amount next to the word goes through `pointWord`.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/features/notices/useNoticesSettingsRow', () => ({ useNoticesSettingsRow: () => ({ row: { icon: 'inbox', label: 'All notifications', value: 'None new' }, newBadge: undefined }) }));
vi.mock('@/features/preferences/hooks/useDailyInspirationSettingsRows', () => ({ useDailyInspirationSettingsRows: () => [] }));
vi.mock('@/features/preferences/hooks/useVibrationSettingsRow', () => ({ useVibrationSettingsRow: () => null }));
vi.mock('@/features/preferences/hooks/useNextSoundSettingsRow', () => ({ useNextSoundSettingsRow: () => null }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('../components/StepperField', () => ({ StepperField: Object.assign(() => null, { displayName: 'StepperField' }) }));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/features/account/components/settings/SettingsSection', () => ({ SettingsSection: Object.assign(() => null, { displayName: 'SettingsSection' }) }));
vi.mock('../components/LowPointsThresholdDialog', () => ({ LowPointsThresholdDialog: Object.assign(() => null, { displayName: 'LowPointsThresholdDialog' }) }));
const lowAlert = vi.hoisted(() => ({ thresholdText: '1' }));
vi.mock('../hooks/useLowPointsAlert', () => ({ useLowPointsAlert: () => ({ isLoaded: true, isOn: true, thresholdText: lowAlert.thresholdText, toggle: vi.fn(), saveThresholdText: vi.fn() }) }));

const { renderHook } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { describePoints, describeWholePoints } = await import('../pointWords');
const { formatPointsWithUnit, pointWord } = await import('@/lib/pointUnits');
const { CreateExamFooter } = await import('@/features/exams/components/CreateExamFooter');
const { ItemsCalculator } = await import('../components/ItemsCalculator');
const { NotificationsSection } = await import('../components/NotificationsSection');
const { PurchaseResultNote } = await import('../components/PurchaseResultNote');
const { buildHistoryRow } = await import('../historyRows');

describe('the unit word', () => {
  it('is "point" only for exactly 1; "points" for a fraction, for none and for more', () => {
    expect(pointWord(1)).toBe('point');
    expect([0, 0.25, 0.5, 0.75, 1.25, 7.5, 1520].map(pointWord)).toEqual(Array(7).fill('points'));
  });

  it('is the same rule in describePoints, describeWholePoints and formatPointsWithUnit', () => {
    expect([1, 2, 3, 4, 5].map(describePoints)).toEqual(['0.25 points', '0.5 points', '0.75 points', '1 point', '1.25 points']);
    expect([1, 2, 3, 4, 5].map(formatPointsWithUnit)).toEqual([1, 2, 3, 4, 5].map(describePoints));
    expect(describePoints(0)).toBe('0 points');
    expect([0, 1, 2].map(describeWholePoints)).toEqual(['0 points', '1 point', '2 points']);
  });
});

describe('the New exam button (Create & start)', () => {
  const footer = (costUnits: number) =>
    callComponent(CreateExamFooter, { isScheduled: false, costUnits, balanceUnits: 40, balanceAfter: 36, problem: null, isBusy: false, isDisabled: false, onSubmit: vi.fn() });

  it('says "1 point" for 4 items, in the price and for a screen reader', () => {
    const tree = footer(4);
    expect(textsIn(tree)).toContain('1 point');
    expect(allNamed(tree, 'Button')[0].props.accessibilityLabel).toBe('Create & start, 1 point');
  });

  it('keeps "points" for amounts above 1', () => {
    expect(textsIn(footer(30))).toContain('7.5 points');
  });
});

describe('the exam cost calculator', () => {
  const unitOf = (pointsForItems: string) => {
    const tree = callComponent(ItemsCalculator, { itemsText: '4', pointsForItems, packPoints: null, itemsInPack: 0, onChangeItemsText: vi.fn(), onStep: vi.fn() });
    return { spoken: allNamed(tree, 'View').find((view) => view.props.accessibilityLiveRegion)?.props.accessibilityLabel, texts: textsIn(tree) };
  };

  it('says "1 point" for 4 items', () => {
    expect(unitOf('1').spoken).toBe('1 point');
    expect(unitOf('1').texts).toContain(' point');
  });

  it('says "points" for 30 items and for a thousand', () => {
    expect(unitOf('7.5').spoken).toBe('7.5 points');
    expect(unitOf('1,520').spoken).toBe('1,520 points');
  });
});

describe('the low points alert', () => {
  it('says "1 point" for a threshold of 1, in the row and the summary', () => {
    lowAlert.thresholdText = '1';
    const section = allNamed(renderHook(() => callComponent(NotificationsSection, {})).result, 'SettingsSection')[0];
    expect(section.props.summary).toBe('Low points alert below 1 point');
    expect((section.props.rows as Array<{ label: string; value?: string }>).find((row) => row.label === 'Alert me below')?.value).toBe('1 point');
  });

  it('says "points" for 5', () => {
    lowAlert.thresholdText = '5';
    const section = allNamed(renderHook(() => callComponent(NotificationsSection, {})).result, 'SettingsSection')[0];
    expect(section.props.summary).toBe('Low points alert below 5 points');
  });
});

describe('a purchase that was added', () => {
  it('says "1 point added." for one point', () => {
    const tree = callComponent(PurchaseResultNote, { purchase: { kind: 'added', addedUnits: 4 }, balanceUnits: null, sendableUnits: null, onCheckAgain: vi.fn(), onDismiss: vi.fn() });
    expect(textsIn(tree).join('')).toContain('1 point added.');
  });
});

describe('the history', () => {
  const row = (type: string, units: number) => buildHistoryRow({ id: 'x', type, units, balanceAfterUnits: 4_000, createdAt: '2026-12-12T01:00:00Z', counterpartyName: null, refundedPurchaseUnits: null, examName: null, itemCount: null } as unknown as PointTransaction, new Date('2026-12-12T02:00:00Z'), 'UTC');

  it('says "1 point" in a title and in what a screen reader hears', () => {
    expect(row('purchase', 4).title).toBe('Bought 1 point');
    expect(row('refund', 4).title).toBe('Purchase refunded');
    expect(row('ad_reward', 4).spokenLabel).toContain('plus 1 point');
    expect(row('exam_charge', -4).spokenLabel).toContain('minus 1 point');
  });

  it('keeps "points" above 1', () => {
    expect(row('purchase', 1120).title).toBe('Bought 280 points');
    expect(row('transfer_in', 30).spokenLabel).toContain('plus 7.5 points');
  });
});

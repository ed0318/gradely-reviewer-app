import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** reviewer-adults-only AC17: Buy points goes straight to the packs for every account, with "Points are not real money" above Buy. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
const held = vi.hoisted(() => ({ buy: vi.fn() }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ sendableUnits: 0 }) }));
vi.mock('@/features/points/hooks/useBuyPoints', () => ({
  useBuyPoints: () => ({
    store: { kind: 'revenuecat' },
    productsStatus: 'ready',
    products: [{ storeProductId: 'pack_100', points: 100, priceCentavos: 4900, units: 400 }],
    chosen: { storeProductId: 'pack_100', points: 100, priceCentavos: 4900, units: 400 },
    bestValueStoreProductId: null,
    pickedId: 'pack_100',
    balanceUnits: 40,
    purchase: { kind: 'idle' },
    itemsText: '',
    pointsForItems: null,
    itemsInChosenPack: 400,
    pickProduct: vi.fn(),
    changeItemsText: vi.fn(),
    stepItemsBy: vi.fn(),
    productsRetryPhase: 'idle',
    retryProducts: vi.fn(),
    buy: held.buy,
    checkAgain: vi.fn(),
    dismissResult: vi.fn(),
  }),
}));

const stubOf = (...names: string[]) => Object.fromEntries(names.map((name) => [name, Object.assign(() => null, { displayName: name })]));
vi.mock('@/components/EmptyStateWithAction', () => stubOf('EmptyStateWithAction'));
vi.mock('@/components/InfoNote', () => stubOf('InfoNote'));
vi.mock('@/components/PushedScreenHeader', () => stubOf('PushedScreenHeader'));
vi.mock('@/components/Screen', () => stubOf('Screen'));
vi.mock('@/features/points/components/BuyPacksSkeleton', () => stubOf('BuyPacksSkeleton'));
vi.mock('@/features/points/components/BuyPointsFooter', () => stubOf('BuyPointsFooter'));
vi.mock('@/features/points/components/DummyStoreSheet', () => stubOf('DummyStoreSheet'));
vi.mock('@/features/points/components/ItemsCalculator', () => stubOf('ItemsCalculator'));
vi.mock('@/features/points/components/BelowZeroBuyNote', () => stubOf('BelowZeroBuyNote'));
vi.mock('@/features/points/components/PackOption', () => stubOf('PackOption'));
vi.mock('@/features/points/components/PointsNotMoneyNote', () => stubOf('PointsNotMoneyNote'));
vi.mock('@/features/points/components/PurchaseResultNote', () => stubOf('PurchaseResultNote'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, collectElements, nameOf } = await import('@/testing/elementTree');
const { default: BuyPointsScreen } = await import('../../../../app/points/buy');

const openBuy = () => renderHook(() => BuyPointsScreen());
type Screen = ReturnType<typeof openBuy>;
const packsShown = (screen: Screen) => allNamed(screen.result, 'PackOption').length;

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanupHooks());

describe('Buy points (AC17)', () => {
  it('goes straight to the packs, with the not-real-money note above Buy and no parent screen', () => {
    const screen = openBuy();
    expect(packsShown(screen)).toBe(1);
    expect(allNamed(screen.result, 'BuyPacksSkeleton')).toHaveLength(0);
    const order = collectElements(screen.result).map(nameOf).filter((name) => name === 'PointsNotMoneyNote' || name === 'BuyPointsFooter');
    expect(order).toEqual(['PointsNotMoneyNote', 'BuyPointsFooter']);
    expect(held.buy).not.toHaveBeenCalled();
  });
});

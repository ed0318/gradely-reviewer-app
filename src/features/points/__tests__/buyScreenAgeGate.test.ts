import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA for reviewer-age-11-plus (B1–B7, AC17, AC18): the Buy points screen asks under-13 (and not-yet-known) accounts
 * to ask a parent first, on every visit, with nothing kept; everyone sees "Points are not real money" above Buy.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
const keystore = vi.hoisted(() => ({ setItemAsync: vi.fn(), getItemAsync: vi.fn(async () => null), deleteItemAsync: vi.fn() }));
vi.mock('expo-secure-store', () => keystore);

const held = vi.hoisted(() => ({ serverAccount: null as { isUnder13?: boolean } | null, buy: vi.fn() }));
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => ({ serverAccount: held.serverAccount }) }));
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
vi.mock('@/features/points/components/AskParentBeforeBuying', () => stubOf('AskParentBeforeBuying'));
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
const { router } = await import('@/testing/expoRouterStub');
const { default: BuyPointsScreen } = await import('../../../../app/points/buy');

const openBuy = () => renderHook(() => BuyPointsScreen());
type Screen = ReturnType<typeof openBuy>;
const gateOf = (screen: Screen) => allNamed(screen.result, 'AskParentBeforeBuying')[0] as unknown as { props: { onContinue: () => void; onNotNow: () => void } } | undefined;
const packsShown = (screen: Screen) => allNamed(screen.result, 'PackOption').length;

beforeEach(() => {
  vi.clearAllMocks();
  held.serverAccount = null;
});
afterEach(() => cleanupHooks());

describe('Ask a parent before you buy (AC17)', () => {
  it.each([
    ['under 13', { isUnder13: true }],
    ['an older server with no flag', {}],
    ['an account not yet loaded from the server', null],
  ])('%s: the gate shows first, with no pack, no Buy button and no note (B1, B5)', (_label, account) => {
    held.serverAccount = account;
    const screen = openBuy();
    expect(gateOf(screen)).toBeDefined();
    expect(packsShown(screen)).toBe(0);
    expect(allNamed(screen.result, 'BuyPointsFooter')).toHaveLength(0);
  });

  it('Continue shows the packs, with the not-real-money note above Buy (B2, B7)', () => {
    held.serverAccount = { isUnder13: true };
    const screen = openBuy();
    gateOf(screen)?.props.onContinue();
    expect(gateOf(screen)).toBeUndefined();
    expect(packsShown(screen)).toBe(1);
    const order = collectElements(screen.result).map(nameOf).filter((name) => name === 'PointsNotMoneyNote' || name === 'BuyPointsFooter');
    expect(order).toEqual(['PointsNotMoneyNote', 'BuyPointsFooter']);
  });

  it('Not now goes back and starts no purchase (B3)', () => {
    held.serverAccount = { isUnder13: true };
    const screen = openBuy();
    gateOf(screen)?.props.onNotNow();
    expect(router.back).toHaveBeenCalledOnce();
    expect(held.buy).not.toHaveBeenCalled();
  });

  it('shows again on the next visit, and keeps nothing on the phone (B4)', () => {
    held.serverAccount = { isUnder13: true };
    const first = openBuy();
    gateOf(first)?.props.onContinue();
    first.unmount();
    const second = openBuy();
    expect(gateOf(second)).toBeDefined();
    expect(keystore.setItemAsync).not.toHaveBeenCalled();
  });
});

describe('13 and up (B6, AC18)', () => {
  it('no gate: the packs and the not-real-money note above Buy show at once', () => {
    held.serverAccount = { isUnder13: false };
    const screen = openBuy();
    expect(gateOf(screen)).toBeUndefined();
    expect(packsShown(screen)).toBe(1);
    const order = collectElements(screen.result).map(nameOf).filter((name) => name === 'PointsNotMoneyNote' || name === 'BuyPointsFooter');
    expect(order).toEqual(['PointsNotMoneyNote', 'BuyPointsFooter']);
  });

  it('a hand-over to an under-13 account on the open screen brings the gate back', () => {
    held.serverAccount = { isUnder13: false };
    const screen = openBuy();
    held.serverAccount = { isUnder13: true };
    screen.rerender();
    expect(gateOf(screen)).toBeDefined();
    expect(packsShown(screen)).toBe(0);
  });
});

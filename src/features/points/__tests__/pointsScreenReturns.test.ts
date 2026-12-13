import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (Addendum A1, A3, A4; AC9): Points is the fifth tab. Send → Done (the button and Back) and
 * History → Get points return to the Points tab with `dismissTo` (both are screens above the tabs, so `navigate`
 * would stack a second (tabs)); the Settings row opens the list and says how many are new.
 */

const held = vi.hoisted(() => ({ newCount: 0, backHandler: null as null | (() => void) }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-notifications', () => ({}));
// Colours read as their own names, so primary and muted can be told apart.
vi.mock('@/theme/theme', async () => ({ ...(await import('@/testing/themeStub')), color: new Proxy({}, { get: (_target, key) => String(key) }) }));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/layout/useIsLargeText', () => ({ useIsLargeText: () => false }));
vi.mock('../send/useFocusHeadingOnMount', () => ({ useFocusHeadingOnMount: () => ({ current: null }) }));
vi.mock('@/notifications/notificationChannels', () => ({ LOW_POINTS_CHANNEL: 'low', setUpNotificationChannels: vi.fn() }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn() }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 40 }) }));
vi.mock('@/features/notices/hooks', () => ({ useNewNoticeCountQuery: () => ({ data: held.newCount }) }));

const stubOf = (...names: string[]) => Object.fromEntries(names.map((name) => [name, Object.assign(() => null, { displayName: name })]));
vi.mock('@shopify/flash-list', () => stubOf('FlashList'));
vi.mock('@/components/EmptyStateWithAction', () => stubOf('EmptyStateWithAction'));
vi.mock('@/components/PushedScreenHeader', () => stubOf('PushedScreenHeader'));
vi.mock('@/components/BackBar', () => stubOf('BackBar'));
vi.mock('@/components/Screen', () => stubOf('Screen'));
vi.mock('@/components/SearchSortControls', () => stubOf('SearchSortControls'));
vi.mock('@/components/TablePager', () => stubOf('TablePager'));
vi.mock('@/features/points/components/BalanceHeader', () => stubOf('BalanceHeader'));
vi.mock('@/features/points/components/HistorySkeleton', () => stubOf('HistorySkeleton'));
vi.mock('@/features/points/components/HistoryRowItem', () => stubOf('HistoryRowItem'));
vi.mock('@/features/points/send/components/SendConfirmStep', () => stubOf('SendConfirmStep'));
vi.mock('@/features/points/send/components/SendFormStep', () => stubOf('SendFormStep'));
vi.mock('@/features/points/hooks/usePointsHistory', () => ({ usePointsHistory: () => ({ status: 'loading', rows: [], isEmpty: false, retryPhase: 'idle' }) }));
vi.mock('@/features/points/send/useSendPoints', () => ({
  useSendPoints: () => ({ state: { step: 'done', sent: { points: 5, balanceUnits: 20, recipient: { displayName: 'Ana' } } }, backAction: 'leave' }),
}));
vi.mock('@/state/useBackThroughSteps', () => ({ useBackThroughSteps: (_isOn: boolean, handler: () => void) => (held.backHandler = handler) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { SendDoneStep } = await import('../send/components/SendDoneStep');
const { useNoticesSettingsRow } = await import('@/features/notices/useNoticesSettingsRow');
const { default: PointsHistoryScreen } = await import('../../../../app/points/history');
const { default: SendPointsScreen } = await import('../../../../app/points/send');

const APP = join(process.cwd(), 'app');

beforeEach(() => {
  vi.clearAllMocks();
  held.newCount = 0;
  held.backHandler = null;
});
afterEach(() => cleanupHooks());

const expectBackToTheOnePointsScreen = () => {
  expect(router.dismissTo).toHaveBeenCalledWith('/points');
  expect(router.push).not.toHaveBeenCalled();
  expect(router.navigate).not.toHaveBeenCalled();
};

describe('Points is the fifth tab (Addendum A1)', () => {
  it('the tabs are Home, Topics, Exams, Progress and Points, and Points is no pushed screen of its own', () => {
    const tabRoutes = readdirSync(join(APP, '(tabs)')).filter((file) => file !== '_layout.tsx').sort();
    expect(tabRoutes).toEqual(['exams.tsx', 'index.tsx', 'points.tsx', 'progress.tsx', 'topics.tsx']);
    expect(existsSync(join(APP, 'points', 'index.tsx'))).toBe(false);
  });
});

describe('back to the one Points tab (Addendum A3, A4)', () => {
  it('Send → Done returns to the Points tab with dismissTo', () => {
    const tree = callComponent(SendDoneStep, { state: { sent: { points: 5, balanceUnits: 20, recipient: { displayName: 'Ana' } } } });
    const done = allNamed(tree, 'Button').find((button) => button.props.label === 'Done');
    (done?.props.onPress as () => void)();
    expectBackToTheOnePointsScreen();
  });

  it('See history from Done pushes History', () => {
    const tree = callComponent(SendDoneStep, { state: { sent: { points: 5, balanceUnits: 20, recipient: { displayName: 'Ana' } } } });
    (allNamed(tree, 'Button').find((button) => button.props.label === 'See history')?.props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith('/points/history');
  });

  it('Back on the Done step (the bar and Android back) goes to Points, never back to confirm', () => {
    const tree = renderHook(() => SendPointsScreen()).result;
    (allNamed(tree, 'BackBar')[0].props.onPress as () => void)();
    expectBackToTheOnePointsScreen();
    expect(router.back).not.toHaveBeenCalled();
    vi.clearAllMocks();
    held.backHandler?.();
    expectBackToTheOnePointsScreen();
  });

  it('History → Get points returns to the Points tab with dismissTo', () => {
    const tree = renderHook(() => PointsHistoryScreen()).result;
    (allNamed(tree, 'BalanceHeader')[0].props.onGetPoints as () => void)();
    expectBackToTheOnePointsScreen();
  });
});

describe('Settings › All notifications (AC9)', () => {
  it('reads "None new" muted with no badge when nothing is new, and opens the list', () => {
    const { row, newBadge } = renderHook(() => useNoticesSettingsRow()).result;
    expect(row).toMatchObject({ label: 'All notifications', value: 'None new' });
    expect(newBadge).toBeUndefined();
    row.onPress?.();
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  it('reads "N new" in the primary colour, with the same words on the section badge', () => {
    held.newCount = 12;
    const { row, newBadge } = renderHook(() => useNoticesSettingsRow()).result;
    expect(row.value).toBe('12 new');
    expect(row.valueColor).toBe('primary');
    expect(newBadge).toBe('12 new');
  });

  it('"None new" is muted, not the primary colour', () => {
    const { row } = renderHook(() => useNoticesSettingsRow()).result;
    expect(row.valueColor).toBe('inkMuted');
  });
});

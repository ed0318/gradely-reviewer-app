import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

// app/points/earn.tsx in both states of EXPO_PUBLIC_EARN_POINTS (a deep link can open it either way).
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => ({ Redirect: function Redirect() { return null; }, router: { push: vi.fn() } }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const stubOf = (name: string) => ({ [name]: function Stub() { return null; } });
vi.mock('@/components/EmptyStateWithAction', () => stubOf('EmptyStateWithAction'));
vi.mock('@/components/PushedScreenHeader', () => stubOf('PushedScreenHeader'));
vi.mock('@/components/Screen', () => stubOf('Screen'));
vi.mock('@/features/points/components/AdExplainerSheet', () => stubOf('AdExplainerSheet'));
vi.mock('@/features/points/components/DummyAdScreen', () => stubOf('DummyAdScreen'));
vi.mock('@/features/points/components/EarnFooter', () => stubOf('EarnFooter'));
vi.mock('@/features/points/components/EarnNoteView', () => stubOf('EarnNoteView'));
vi.mock('@/features/points/components/EarnStatusCard', () => ({ ...stubOf('EarnStatusCard'), ...stubOf('EarnStatusCardSkeleton') }));
vi.mock('@/features/points/components/WhyAdPointsSheet', () => stubOf('WhyAdPointsSheet'));
vi.mock('@/features/points/hooks/useEarnPoints', () => ({ useEarnPoints: vi.fn() }));
vi.mock('@/api/mock/mockAdMode', () => ({ isMockAdAvailable: false }));

const switchState = vi.hoisted(() => ({ isOn: false }));
vi.mock('@/features/points/earnPointsSwitch', () => ({
  get isEarnPointsOn() {
    return switchState.isOn;
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { nameOf } = await import('@/testing/elementTree');
const { Redirect } = await import('expo-router');
const { useEarnPoints } = await import('@/features/points/hooks/useEarnPoints');
const { default: EarnPointsRoute } = await import('../../../../app/points/earn');

const renderRoute = () => renderHook(() => EarnPointsRoute()).result as ReactElement<Record<string, unknown>>;

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('app/points/earn.tsx', () => {
  it('Earn points OFF: a deep link redirects to the Points tab and the Earn flow never runs', () => {
    switchState.isOn = false;
    const route = renderRoute();
    expect(route.type).toBe(Redirect);
    expect(route.props.href).toBe('/points');
    expect(useEarnPoints).not.toHaveBeenCalled();
  });

  it('Earn points ON: the route is the Earn screen, not a redirect', () => {
    switchState.isOn = true;
    const route = renderRoute();
    expect(route.type).not.toBe(Redirect);
    expect(nameOf(route)).toBe('EarnPointsScreen');
  });
});

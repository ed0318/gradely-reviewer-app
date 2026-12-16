import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** AC14, AC15, AC17, AC18: the ad audience comes from the server's account (unknown = under 13), and the Buy screen's two new pieces. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));

const account = vi.hoisted(() => ({ serverAccount: null as { isUnder13?: boolean } | null }));
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => account }));
const flowDeps = vi.hoisted(() => ({ current: null as { isUnder13: () => boolean } | null }));
vi.mock('../ads/rewardedAdFlow', () => ({
  createRewardedAdFlow: (deps: { isUnder13: () => boolean }) => {
    flowDeps.current = deps;
    return { subscribe: () => () => undefined, getState: () => ({ phase: 'idle' }), attach: vi.fn(), detach: vi.fn(), watch: vi.fn(), acceptExplainer: vi.fn(), cancel: vi.fn() };
  },
}));
vi.mock('../ads/getAdsGateway', () => ({ getAdsGateway: () => ({}), getRewardedAdUnitId: () => 'unit' }));
vi.mock('../ads/adExplainer', () => ({ hasAcceptedAdExplainer: async () => true, rememberAdExplainer: async () => undefined }));
vi.mock('../actions', () => ({ checkLowPoints: async () => undefined }));
vi.mock('@/api/pointAds', () => ({ issueAdToken: vi.fn(), fetchAdStatus: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { useRewardedAd } = await import('../hooks/useRewardedAd');
const { AskParentBeforeBuying } = await import('../components/AskParentBeforeBuying');
const { PointsNotMoneyNote } = await import('../components/PointsNotMoneyNote');

const handlers = { balanceUnits: 0, onCredited: vi.fn(), onRefused: vi.fn(), onGaveUp: vi.fn() };

beforeEach(() => {
  account.serverAccount = null;
});
afterEach(() => cleanupHooks());

describe('the ad audience (AC14, AC15)', () => {
  it('is under 13 while the account has not loaded from the server', () => {
    renderHook(() => useRewardedAd(handlers));
    expect(flowDeps.current?.isUnder13()).toBe(true);
  });

  it('is under 13 for an older server that does not send the flag', () => {
    account.serverAccount = {};
    renderHook(() => useRewardedAd(handlers));
    expect(flowDeps.current?.isUnder13()).toBe(true);
  });

  it('follows the server flag, and a change (another account, a birthday) counts at the next tap with no restart', () => {
    account.serverAccount = { isUnder13: true };
    const form = renderHook(() => useRewardedAd(handlers));
    expect(flowDeps.current?.isUnder13()).toBe(true);
    account.serverAccount = { isUnder13: false };
    form.rerender();
    expect(flowDeps.current?.isUnder13()).toBe(false);
  });
});

describe('Ask a parent before you buy (AC17)', () => {
  it('has the exact words, Continue and Not now', () => {
    const onContinue = vi.fn();
    const onNotNow = vi.fn();
    const tree = callComponent(AskParentBeforeBuying, { onContinue, onNotNow });
    expect(textsIn(tree)).toEqual([
      'Ask a parent before you buy',
      'Buying points costs real money. Show a parent or guardian the packs and the price, and ask if you can buy.',
      'Google Play or the App Store may ask them to approve it too.',
    ]);
    const buttons = allNamed(tree, 'Button');
    expect(buttons.map((button) => button.props.label)).toEqual(['Continue', 'Not now']);
    expect(buttons[0].props.onPress).toBe(onContinue);
    expect(buttons[1].props.onPress).toBe(onNotNow);
  });
});

describe('Points are not real money (AC18)', () => {
  it('is one spoken line with the exact words', () => {
    const tree = callComponent(PointsNotMoneyNote, {});
    const text = 'Points are not real money. You cannot sell them or change them into money. They pay for exams in the app.';
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe(text);
    expect(allNamed(tree, 'View')[0].props).toMatchObject({ accessible: true, accessibilityLabel: text });
  });
});

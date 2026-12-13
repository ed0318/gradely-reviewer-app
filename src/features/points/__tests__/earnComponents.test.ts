import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdBonus } from '@/api/pointAds';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/ProgressBar', () => import('@/testing/componentStubs'));

const gateway = { isPrivacyOptionsRequired: vi.fn(), showPrivacyOptions: vi.fn() };
vi.mock('../ads/getAdsGateway', () => ({ getAdsGateway: () => gateway }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { EarnBonusProgress } = await import('../components/EarnBonusProgress');
const { EarnFooter } = await import('../components/EarnFooter');
const { useAdPrivacyChoices } = await import('../ads/hooks/useAdPrivacyChoices');

const BONUS: AdBonus = { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 37 };
const BUTTON = { kind: 'button', label: 'Watch an ad · +0.5 points', accessibilityLabel: 'Watch an ad to earn 0.5 points', isBusy: false, isDisabled: false } as const;

afterEach(() => cleanupHooks());

describe('EarnBonusProgress', () => {
  it('shows the progress in Ed\'s format, the offer and the honest expiry line, from the server numbers', () => {
    const tree = callComponent(EarnBonusProgress, { bonus: BONUS });
    expect(textsIn(tree)).toEqual([
      '37 of 100 in the last 5 days',
      'Watch 100 ads in any 5 days for +5 points.',
      'Ads you watched more than 5 days ago stop counting.',
    ]);
    expect(allNamed(tree, 'ProgressBar')[0].props.progress).toBeCloseTo(0.37);
  });

  it('is one block for a screen reader', () => {
    const tree = callComponent(EarnBonusProgress, { bonus: BONUS });
    const [block] = allNamed(tree, 'View').filter((view) => view.props.accessible === true);
    expect(block.props.accessibilityLabel).toBe('Bonus. 37 of 100 ads in the last 5 days. Watch 100 ads in any 5 days for 5 more points.');
  });
});

describe('EarnFooter', () => {
  const draw = (props: Record<string, unknown>) => callComponent(EarnFooter, { footer: BUTTON, bonusLine: null, onPress: vi.fn(), onWhy: vi.fn(), ...props });

  it('pins the bonus progress above the button, so it shows before every ad', () => {
    const texts = textsIn(draw({ bonusLine: 'Bonus: 37 of 100 in the last 5 days' }));
    expect(texts[0]).toBe('Bonus: 37 of 100 in the last 5 days');
  });

  it('leaves the line out with the bonus off', () => {
    expect(textsIn(draw({}))[0]).toBe('Points from ads stay with you and never expire.');
  });

  it('replaces the button with the cap words, and keeps the bonus line', () => {
    const tree = draw({ footer: { kind: 'capped', text: 'You have watched 10 ads. Your next ad is at 8:00 PM.' }, bonusLine: 'Bonus: 1 of 100 in the last 5 days' });
    expect(allNamed(tree, 'Button')).toHaveLength(0);
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe('You have watched 10 ads. Your next ad is at 8:00 PM.');
    expect(textsIn(tree)[0]).toBe('Bonus: 1 of 100 in the last 5 days');
  });

  it('has the "Why?" link, read as why ad points cannot be sent', () => {
    const onWhy = vi.fn();
    const [link] = allNamed(draw({ onWhy }), 'Pressable');
    expect(link.props).toMatchObject({ accessibilityRole: 'link', accessibilityLabel: 'Why points from ads cannot be sent' });
    (link.props.onPress as () => void)();
    expect(onWhy).toHaveBeenCalledOnce();
  });
});

describe('Settings: Ad privacy choices', () => {
  it('is shown only where Google says the choice is required, and opens Google\'s form', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    gateway.showPrivacyOptions.mockResolvedValue(undefined);
    const hook = renderHook(() => useAdPrivacyChoices());
    await settle();
    expect(hook.result.isRequired).toBe(true);
    expect(await hook.result.open()).toBe(true);
    expect(gateway.showPrivacyOptions).toHaveBeenCalledOnce();
  });

  it('is not there when it is not required', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(false);
    const hook = renderHook(() => useAdPrivacyChoices());
    await settle();
    expect(hook.result.isRequired).toBe(false);
  });

  it('reports that the form could not open', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    gateway.showPrivacyOptions.mockRejectedValue(new Error('offline'));
    const hook = renderHook(() => useAdPrivacyChoices());
    await settle();
    expect(await hook.result.open()).toBe(false);
  });

  it('sets nothing after it was closed before Google answered', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    const hook = renderHook(() => useAdPrivacyChoices());
    hook.unmount();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

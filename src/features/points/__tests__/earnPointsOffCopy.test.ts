import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The Send points and History words in both states of EXPO_PUBLIC_EARN_POINTS.
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/InlineActionButton', () => import('@/testing/componentStubs'));
vi.mock('expo-clipboard', () => ({ getStringAsync: vi.fn(), setStringAsync: vi.fn() }));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));

// The real sheet pulls in the bottom-sheet native library; only whether it is mounted matters here.
vi.mock('../components/WhyAdPointsSheet', () => ({ WhyAdPointsSheet: function WhyAdPointsSheet() { return null; } }));

const switchState = vi.hoisted(() => ({ isOn: true }));
vi.mock('../earnPointsSwitch', () => ({
  get isEarnPointsOn() {
    return switchState.isOn;
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { describePointsError, describeUnsendableRule } = await import('../send/sendWords');
const { describeEmptyHistory } = await import('../historyRows');
const { SendHowItWorks } = await import('../send/components/SendHowItWorks');
const { SendFormStep } = await import('../send/components/SendFormStep');
const { createInitialSendState } = await import('../send/sendPointsState');

const AD_WORDS = 'Points from ads and points sent to you cannot be sent on.';
const PLAIN_WORDS = 'Points sent to you cannot be sent on.';

function renderFormStep(maxPoints: number | null) {
  const noop = vi.fn();
  const props = {
    state: createInitialSendState(), pointsText: '', maxPoints, sendableUnits: maxPoints === null ? null : maxPoints * 4, canContinue: false, sendableStatus: 'ready' as const,
    onRetrySendable: noop, onChangeRecipientId: noop, onPasteRecipientId: noop, onChangePointsText: noop, onStepPoints: noop, onBlurRecipientId: noop, onBlurPoints: noop, onContinue: noop,
  };
  return renderHook(() => SendFormStep(props as never)).result;
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  switchState.isOn = true;
});

describe('Send points and History words, Earn points ON', () => {
  it('keeps the ad words everywhere', () => {
    expect(describeUnsendableRule()).toBe(AD_WORDS);
    expect(describePointsError('over_sendable', 95)).toBe(`You can send up to 95 points. ${AD_WORDS}`);
    expect(describeEmptyHistory()).toBe('No points history yet. Your purchases, ads, sent and received points, and exams show up here.');
  });

  it('How sending works keeps rule 2 and the "Why ad points stay with you" link', () => {
    const tree = callComponent(SendHowItWorks, { onOpenWhy: vi.fn() });
    const texts = textsIn(tree).join('|');
    expect(texts).toContain(AD_WORDS);
    expect(texts).toContain('Why ad points stay with you');
    expect(allNamed(tree, 'Pressable')).toHaveLength(1);
  });

  it('the form keeps the ad words in its nothing-to-send note and mounts the ad sheet', () => {
    const tree = renderFormStep(0);
    expect(allNamed(tree, 'InfoNote').map((note) => note.props.text)).toContain(`Only points you buy can be sent. ${AD_WORDS}`);
    expect(allNamed(tree, 'WhyAdPointsSheet')).toHaveLength(1);
  });
});

describe('Send points and History words, Earn points OFF', () => {
  beforeEach(() => {
    switchState.isOn = false;
  });

  it('never says ads', () => {
    expect(describeUnsendableRule()).toBe(PLAIN_WORDS);
    expect(describePointsError('over_sendable', 95)).toBe(`You can send up to 95 points. ${PLAIN_WORDS}`);
    expect(describePointsError('over_sendable', 0)).toBe('You have no points to send. Only points you buy can be sent.');
    expect(describeEmptyHistory()).toBe('No points history yet. Your purchases, sent and received points, and exams show up here.');
  });

  it('How sending works has rule 2 without ads and no link to the ad sheet', () => {
    const tree = callComponent(SendHowItWorks, { onOpenWhy: vi.fn() });
    const texts = textsIn(tree).join('|');
    expect(texts).toContain(PLAIN_WORDS);
    expect(texts).not.toMatch(/\bads?\b/i);
    expect(allNamed(tree, 'Pressable')).toHaveLength(0);
  });

  it('the form has no ad words in its nothing-to-send note and does not mount the ad sheet', () => {
    const tree = renderFormStep(0);
    expect(allNamed(tree, 'InfoNote').map((note) => note.props.text)).toContain(`Only points you buy can be sent. ${PLAIN_WORDS}`);
    expect(allNamed(tree, 'WhyAdPointsSheet')).toHaveLength(0);
    expect(textsIn(tree).join('|')).not.toMatch(/\bads?\b/i);
  });
});

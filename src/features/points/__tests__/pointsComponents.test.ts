import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdStatus } from '@/api/pointAds';
import type { TransferPreview } from '@/api/pointTransfers';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../earnPointsSwitch', () => ({ isEarnPointsOn: true }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textOf, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { PointsActionList } = await import('../components/PointsActionList');
const { PackOption } = await import('../components/PackOption');
const { StepperField } = await import('../components/StepperField');
const { createInitialSendState } = await import('../send/sendPointsState');
const { SendConfirmStep } = await import('../send/components/SendConfirmStep');

const STATUS: AdStatus = { enabled: true, reason: null, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12, adsLeft: 5, nextSlotAt: '2026-12-07T04:00:00Z', canWatch: true, balanceUnits: 568, sendableUnits: 568, bonus: null };
const PREVIEW: TransferPreview = { recipient: { displayName: 'Ben C.', publicId: 'BenC4k9' }, points: 50, units: 200, balanceAfterUnits: 368, sendableAfterUnits: 368 };
const handlers = { onEarn: vi.fn(), onBuy: vi.fn(), onSend: vi.fn() };
const rowTitles = (tree: unknown) => allNamed(tree, 'PointsActionRow').map((row) => row.props.title);
const press = (element: { props: Record<string, unknown> } | undefined) => (element?.props.onPress as () => void)();

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('PointsActionList (Points tab rows)', () => {
  it('shows Earn, Buy from the cheapest price, and Send (AC5)', () => {
    const tree = callComponent(PointsActionList, { adStatus: STATUS, isOffline: false, sendableUnits: 568, cheapestPrice: '₱49', ...handlers });
    expect(rowTitles(tree)).toEqual(['Earn points', 'Buy points', 'Send points']);
    expect(allNamed(tree, 'PointsActionRow')[1].props.subtitle).toBe('From ₱49');
  });

  it('hides the Earn row when the server has ads switched off (AC13)', () => {
    const tree = callComponent(PointsActionList, { adStatus: { ...STATUS, enabled: false, reason: 'ads_disabled' }, isOffline: false, sendableUnits: 568, cheapestPrice: null, ...handlers });
    expect(rowTitles(tree)).toEqual(['Buy points', 'Send points']);
  });

  it('tells Ben (less than 1 point to send) to buy points to send, aloud too', () => {
    const tree = callComponent(PointsActionList, { adStatus: STATUS, isOffline: false, sendableUnits: 3, cheapestPrice: null, ...handlers });
    const send = allNamed(tree, 'PointsActionRow')[2];
    expect(send.props.subtitle).toBe('Buy points to send');
    expect(send.props.accessibilityLabel).toBe('Send points. You have no points to send. Buy points to send.');
  });

  it('wires each row to its own screen', () => {
    const tree = callComponent(PointsActionList, { adStatus: STATUS, isOffline: false, sendableUnits: 568, cheapestPrice: null, ...handlers });
    allNamed(tree, 'PointsActionRow').forEach(press);
    expect(handlers.onEarn).toHaveBeenCalledTimes(1);
    expect(handlers.onBuy).toHaveBeenCalledTimes(1);
    expect(handlers.onSend).toHaveBeenCalledTimes(1);
  });
});

describe('PackOption (Buy points)', () => {
  const PACK = { id: 4, storeProductId: 'reviewer_points_375', points: 375, units: 1500, priceCentavos: 24900 };

  it('is a radio read as "375 points, ₱249, best value", checked when picked (AC15)', () => {
    const onPick = vi.fn();
    const tree = callComponent(PackOption, { product: PACK, isPicked: true, isBestValue: true, isDisabled: false, onPick }) as { props: Record<string, unknown> };
    expect(tree.props).toMatchObject({ accessibilityRole: 'radio', accessibilityLabel: '375 points, ₱249, best value', accessibilityState: { checked: true, disabled: false } });
    expect(textsIn(tree)).toContain('Best value');
    press(tree);
    expect(onPick).toHaveBeenCalledWith('reviewer_points_375');
  });

  it('has no Best value tag on the other packs, and is off while buying', () => {
    const tree = callComponent(PackOption, { product: { ...PACK, points: 50, priceCentavos: 4900 }, isPicked: false, isBestValue: false, isDisabled: true, onPick: vi.fn() }) as { props: Record<string, unknown> };
    expect(textsIn(tree)).not.toContain('Best value');
    expect(tree.props.disabled).toBe(true);
  });
});

describe('StepperField', () => {
  it('labels − and + for screen readers, and turns both off with the box when disabled (AC38)', () => {
    const onStep = vi.fn();
    const props = { value: '10', onChangeText: vi.fn(), onStep, fewerLabel: 'Send 1 point fewer', moreLabel: 'Send 1 point more', inputLabel: 'Points to send', maxLength: 6 };
    const enabled = callComponent(StepperField, props);
    const buttons = allNamed(enabled, 'StepButton');
    expect(buttons.map((button) => button.props.label)).toEqual(['Send 1 point fewer', 'Send 1 point more']);
    expect(allNamed(enabled, 'TextInput')[0].props).toMatchObject({ accessibilityLabel: 'Points to send', keyboardType: 'number-pad', editable: true });

    const disabled = callComponent(StepperField, { ...props, isDisabled: true });
    expect(allNamed(disabled, 'StepButton').every((button) => button.props.isDisabled === true)).toBe(true);
    expect(allNamed(disabled, 'TextInput')[0].props.editable).toBe(false);
  });
});

describe('SendConfirmStep', () => {
  const confirmState = { ...createInitialSendState(), step: 'confirm' as const, preview: PREVIEW, request: { recipientPublicId: 'BenC4k9', points: 50 }, idempotencyKey: 'key-1' };
  const render = (state: typeof confirmState | Record<string, unknown>) => {
    const onSend = vi.fn();
    const onChange = vi.fn();
    const hook = renderHook(() => SendConfirmStep({ state: state as never, onSend, onChange }));
    const buttons = allNamed(hook.result, 'Button');
    return { tree: hook.result, onSend, onChange, labels: buttons.map((button) => button.props.label), button: (label: string) => buttons.find((b) => b.props.label === label) };
  };

  it('shows who, how many and what is left, with Send and Change (AC20)', () => {
    const view = render(confirmState);
    const texts = textsIn(view.tree);
    expect(texts).toContain('Send 50 points to Ben C.?');
    expect(texts).toContain('User ID BenC4k9');
    expect(texts.join(' ')).not.toContain('@');
    expect(texts.some((text) => text.includes('You will have') && text.includes('92'))).toBe(true);
    expect(view.labels).toEqual(['Send 50 points', 'Change']);
    expect(view.button('Send 50 points')?.props.accessibilityLabel).toBe('Send 50 points to Ben C.');
  });

  it('says "point" for one point', () => {
    const view = render({ ...confirmState, preview: { ...PREVIEW, points: 1, units: 4 } });
    expect(view.labels[0]).toBe('Send 1 point');
  });

  it('after an unclear answer: Try again and Check history, never Change (AC22)', () => {
    const view = render({ ...confirmState, confirmProblem: 'unclear' });
    expect(view.labels).toEqual(['Try again', 'Check history']);
    press(view.button('Check history'));
    expect(router.push).toHaveBeenCalledWith('/points/history');
  });

  it('while sending: busy, Change off', () => {
    const view = render({ ...confirmState, step: 'sending' });
    expect(view.button('Sending…')?.props.isBusy).toBe(true);
    expect(view.button('Change')?.props.isDisabled).toBe(true);
  });

  it('after "details changed": only Change is left', () => {
    expect(render({ ...confirmState, confirmProblem: 'changed' }).labels).toEqual(['Change']);
  });

  it('AC15: the ID line is spelled for a screen reader', () => {
    const idLine = allNamed(render(confirmState).tree, 'Text').find((text) => textOf(text) === 'User ID BenC4k9');
    expect(idLine?.props.accessibilityLabel).toBe('User ID: capital B, small e, small n, capital C, four, small k, nine');
  });

  it('a recipient with no name shows as "User {id}", spelled in the spoken labels', () => {
    const view = render({ ...confirmState, preview: { ...PREVIEW, recipient: { displayName: 'User aB3xK9q', publicId: 'aB3xK9q' } } });
    const spoken = 'Send 50 points to User small a, capital B, three, small x, capital K, nine, small q?';
    expect(textsIn(view.tree)).toContain('Send 50 points to User aB3xK9q?');
    expect(allNamed(view.tree, 'Text').find((text) => text.props.accessibilityRole === 'header')?.props.accessibilityLabel).toBe(spoken);
    expect(view.button('Send 50 points')?.props.accessibilityLabel).toBe('Send 50 points to User small a, capital B, three, small x, capital K, nine, small q');
  });

  it('draws nothing without a preview', () => {
    expect(render(createInitialSendState()).tree).toBeNull();
  });

  it('heading is announced as a header', () => {
    const header = allNamed(render(confirmState).tree, 'Text').find((text) => text.props.accessibilityRole === 'header');
    expect(textOf(header)).toBe('Send 50 points to Ben C.?');
  });
});

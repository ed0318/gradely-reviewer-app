import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('../Card', () => import('@/testing/componentStubs'));
vi.mock('../Button', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { HomeSectionReadError } = await import('../HomeSectionReadError');

describe('HomeSectionReadError', () => {
  it('shows the message and a Try again that asks again', () => {
    const onRetry = vi.fn();
    const tree = callComponent(HomeSectionReadError, { message: "Couldn't read your topics from this phone.", isRetrying: false, onRetry });
    expect(textsIn(tree)).toEqual(["Couldn't read your topics from this phone."]);
    const button = allNamed(tree, 'Button')[0];
    expect(button.props).toMatchObject({ label: 'Try again', isBusy: false, isDisabled: false });
    (button.props.onPress as () => void)();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('while retrying, the button is busy and cannot be tapped again', () => {
    const tree = callComponent(HomeSectionReadError, { message: 'x', isRetrying: true, onRetry: vi.fn() });
    expect(allNamed(tree, 'Button')[0].props).toMatchObject({ isBusy: true, isDisabled: true });
  });
});

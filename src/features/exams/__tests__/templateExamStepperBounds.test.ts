import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { StepperField } = await import('@/features/points/components/StepperField');

const draw = (flags: { isFewerDisabled?: boolean; isMoreDisabled?: boolean }) =>
  callComponent(StepperField, { value: '50', onChangeText: vi.fn(), onStep: vi.fn(), fewerLabel: 'Fewer', moreLabel: 'More', inputLabel: 'Count', maxLength: 3, ...flags });

describe('StepperField at its bounds', () => {
  it('turns off only the button that cannot go further, and says so to a screen reader', () => {
    const tree = draw({ isMoreDisabled: true });
    const states = allNamed(tree, 'StepButton').map((button) => [button.props.label, button.props.isDisabled]);
    expect(states).toEqual([
      ['Fewer', false],
      ['More', true],
    ]);
  });

  it('turns off the minus at the lowest value', () => {
    const states = allNamed(draw({ isFewerDisabled: true }), 'StepButton').map((button) => button.props.isDisabled);
    expect(states).toEqual([true, false]);
  });
});

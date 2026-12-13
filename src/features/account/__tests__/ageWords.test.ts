import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/errors';
import { AGE_NOT_CONFIRMED, describeAccountError } from '../describeAccountError';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { AgeCheckbox, AGE_BOX_ERROR } = await import('../components/AgeCheckbox');
const { AgeConfirmationDialog } = await import('../components/AgeConfirmationDialog');

describe('the age words', () => {
  it('says the server could not confirm the age, for a refused field or a refused social sign-in', () => {
    expect(AGE_NOT_CONFIRMED).toBe('We could not confirm your age. Tap the box and try again.');
    expect(describeAccountError(new ApiError(422, 'validation_failed', 'x', { age_confirmed: ['You must confirm.'] }))).toBe(AGE_NOT_CONFIRMED);
    expect(describeAccountError(new ApiError(422, 'age_confirmation_required', 'x'))).toBe(AGE_NOT_CONFIRMED);
  });
});

describe('AgeCheckbox', () => {
  const box = (props: Partial<Parameters<typeof AgeCheckbox>[0]> = {}) =>
    callComponent(AgeCheckbox, { isTicked: false, showsError: false, isDisabled: false, onToggle: vi.fn(), ...props });

  it('is a checkbox read as "I am 16 or older", showing "I\'m 16 or older", unticked', () => {
    const tree = box();
    const [row] = allNamed(tree, 'Pressable');
    expect(row.props).toMatchObject({ accessibilityRole: 'checkbox', accessibilityLabel: 'I am 16 or older', accessibilityState: { checked: false, disabled: false } });
    expect(textsIn(tree)).toEqual(["I'm 16 or older"]);
  });

  it('shows the error under it only while unticked, and is checked once ticked', () => {
    expect(allNamed(box({ showsError: true }), 'FormMessage')[0].props.text).toBe(AGE_BOX_ERROR);
    expect(AGE_BOX_ERROR).toBe('Tap the box to confirm you are 16 or older.');
    expect(allNamed(box({ showsError: true, isTicked: true }), 'FormMessage')).toHaveLength(0);
    expect(allNamed(box({ isTicked: true }), 'Pressable')[0].props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('AgeConfirmationDialog ("One more thing")', () => {
  it('has the final words and two buttons, and Android back is Cancel', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const tree = callComponent(AgeConfirmationDialog, { visible: true, onConfirm, onCancel });
    expect(textsIn(tree)).toEqual(['One more thing', 'Confirm you are 16 or older to finish making your account.']);
    const buttons = allNamed(tree, 'Button');
    expect(buttons.map((button) => button.props.label)).toEqual(['I am 16 or older', 'Cancel']);
    (buttons[0].props.onPress as () => void)();
    (buttons[1].props.onPress as () => void)();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
    expect(allNamed(tree, 'Modal')[0].props.onRequestClose).toBe(onCancel);
  });
});

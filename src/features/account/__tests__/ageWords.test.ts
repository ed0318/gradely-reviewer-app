import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/errors';
import { describeAccountError } from '../describeAccountError';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/ComboBox', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('react-native');
const { GuardianTick } = await import('../components/GuardianTick');
const { UnderAgeRefusal } = await import('../components/UnderAgeRefusal');
const { DeclareAgeFields } = await import('../components/DeclareAgeFields');
const { DeclareAgeDialog } = await import('../components/DeclareAgeDialog');

describe('the age words (copy, final)', () => {
  it('words each code the server can answer with', () => {
    expect(describeAccountError(new ApiError(422, 'age_confirmation_required', 'x'))).toBe('Tell us your birth month and year to finish making your account.');
    expect(describeAccountError(new ApiError(422, 'age_too_young', 'x'))).toBe('Gradely Reviewer is for ages 11 and up.');
    expect(describeAccountError(new ApiError(422, 'guardian_agreement_required', 'x'))).toBe('Ask your parent or guardian, then tick the box to go on.');
  });

  it("uses the field's own message for a wrong birth month or year, and a fallback", () => {
    expect(describeAccountError(new ApiError(422, 'validation_failed', 'x', { birth_month: ['Pick a real month.'] }))).toBe('Pick a real month.');
    expect(describeAccountError(new ApiError(422, 'validation_failed', 'x', { birth_year: [] }))).toBe('Pick your birth month and year again.');
  });
});

describe('GuardianTick', () => {
  it('is a checkbox read as "My parent or guardian agrees, checkbox", showing the exact words, with its state', () => {
    const tree = callComponent(GuardianTick, { isTicked: false, isDisabled: false, onToggle: vi.fn() });
    const [row] = allNamed(tree, 'Pressable');
    expect(row.props).toMatchObject({ accessibilityRole: 'checkbox', accessibilityLabel: 'My parent or guardian agrees, checkbox', accessibilityState: { checked: false, disabled: false } });
    expect(textsIn(tree)).toEqual(['My parent or guardian agrees']);
    const ticked = callComponent(GuardianTick, { isTicked: true, isDisabled: false, onToggle: vi.fn() });
    expect(allNamed(ticked, 'Pressable')[0].props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('UnderAgeRefusal', () => {
  it('says the refusal in its own words, with a Close button, and announces it once', () => {
    const onClose = vi.fn();
    const form = renderHook(() => UnderAgeRefusal({ onClose }));
    expect(textsIn(form.result)).toEqual([
      'Gradely Reviewer is for ages 11 and up',
      'We could not make an account. Sign-up stays closed on this phone for 24 hours. This phone keeps only the time you tried, not your birth date, and nothing was sent to us. You are welcome to come back when you are 11 or older.',
    ]);
    expect(allNamed(form.result, 'Button')[0].props).toMatchObject({ label: 'Close', onPress: onClose });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Gradely Reviewer is for ages 11 and up');
    cleanupHooks();
  });
});

type Age = Parameters<typeof DeclareAgeFields>[0]['age'];
const AGE: Age = {
  isOpen: true, isRefused: false, checkBlocked: () => false, month: '', year: '', isGuardianAgreed: false, band: null, showsGuardian: false, canContinue: false, message: null,
  monthOptions: [], yearOptions: [], open: vi.fn(), close: vi.fn(), refuse: vi.fn(), setMonth: vi.fn(), setYear: vi.fn(), setGuardianAgreed: vi.fn(), demandGuardian: vi.fn(), showMessage: vi.fn(), readDeclaredAge: () => null,
};

describe('DeclareAgeFields', () => {
  const render = (patch: Partial<Age> = {}, isBusy = false) => callComponent(DeclareAgeFields, { age: { ...AGE, ...patch }, isBusy, onContinue: vi.fn(), onCancel: vi.fn() });

  it('has the title, the body, Month and Year with nothing picked, and no tick (AC1)', () => {
    const tree = render();
    expect(textsIn(tree)).toEqual(['Your birth month and year', 'We use these to check that Gradely Reviewer is right for you. We keep the month and year, never the day.']);
    expect(allNamed(tree, 'ComboBox').map((box) => [box.props.label, box.props.value, box.props.placeholder])).toEqual([
      ['Month', '', 'Pick a month'],
      ['Year', '', 'Pick a year'],
    ]);
    expect(allNamed(tree, 'GuardianTick')).toHaveLength(0);
    const [continueButton] = allNamed(tree, 'Button');
    expect(continueButton.props).toMatchObject({ label: 'Continue', isDisabled: true, accessibilityHint: 'Pick your month and year to go on.' });
  });

  it('shows the guardian note and tick for 11 and 12, with the tick hint while it is off (AC2)', () => {
    const tree = render({ band: 'eleven_to_twelve', showsGuardian: true, month: '12', year: '2013' });
    expect(textsIn(tree)).toContain('Ask your parent or guardian first. They can read our privacy policy at gradely.ph/reviewer/privacy.');
    expect(allNamed(tree, 'GuardianTick')).toHaveLength(1);
    expect(allNamed(tree, 'Button')[0].props.accessibilityHint).toBe('Tick the box to go on.');
  });

  it('turns Continue on when ready, and reads "Please wait" while busy (AC7)', () => {
    expect(allNamed(render({ canContinue: true, band: 'thirteen_plus' }), 'Button')[0].props).toMatchObject({ isDisabled: false, accessibilityHint: undefined });
    const busy = allNamed(render({ canContinue: true }, true), 'Button');
    expect(busy[0].props).toMatchObject({ isBusy: true, accessibilityLabel: 'Please wait' });
    expect(busy[1].props).toMatchObject({ label: 'Cancel', isDisabled: true });
  });

  it('shows a message in the dialog (AC8)', () => {
    expect(allNamed(render({ message: 'You appear to be offline. Connect and try again.' }), 'FormMessage')[0].props.text).toBe('You appear to be offline. Connect and try again.');
  });
});

describe('DeclareAgeDialog', () => {
  it('shows the fields, then the refusal in the same card, and Android back is Cancel', () => {
    const onCancel = vi.fn();
    const props = { isBusy: false, onContinue: vi.fn(), onCancel };
    const fields = callComponent(DeclareAgeDialog, { age: AGE, ...props });
    expect(allNamed(fields, 'DeclareAgeFields')).toHaveLength(1);
    expect(allNamed(fields, 'Modal')[0].props).toMatchObject({ visible: true, onRequestClose: onCancel });
    const refusal = callComponent(DeclareAgeDialog, { age: { ...AGE, isRefused: true }, ...props });
    expect(allNamed(refusal, 'UnderAgeRefusal')).toHaveLength(1);
    expect(allNamed(refusal, 'DeclareAgeFields')).toHaveLength(0);
  });
});

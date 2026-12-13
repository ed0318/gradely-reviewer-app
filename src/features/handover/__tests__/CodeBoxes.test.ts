import { describe, expect, it, vi } from 'vitest';

/**
 * Device pass, 12 Dec: VoiceOver found nothing to type the hand-over code into. The field was `opacity: 0` and 1pt
 * wide, which iOS leaves out of the accessibility tree. It is now one real, transparent field over the boxes.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { CodeBoxes } = await import('../components/CodeBoxes');

const render = (value: string) => callComponent(CodeBoxes, { value, length: 6, onChangeText: vi.fn(), isEditable: true });

describe('the hand-over code field', () => {
  it('is one reachable, labelled input that is not hidden or see-through', () => {
    const [input] = allNamed(render(''), 'TextInput');
    expect(input.props.accessibilityLabel).toBe('6-digit code');
    expect(input.props.accessible).toBe(true);
    expect(input.props.importantForAccessibility).not.toBe('no');
    expect(input.props.accessibilityElementsHidden).toBeFalsy();
    const style = input.props.style as Record<string, unknown>;
    expect(style.opacity).toBeUndefined();
    expect(style.width).not.toBe(1);
    expect(style.height).not.toBe(1);
  });

  it('says how many digits are in, and which', () => {
    const spoken = (value: string) => (allNamed(render(value), 'TextInput')[0].props.accessibilityValue as { text: string }).text;
    expect(spoken('')).toBe('empty, 0 of 6 digits');
    expect(spoken('120')).toBe('1 2 0, 3 of 6 digits');
  });

  it('hides the drawn boxes from screen readers, so each digit is not read twice', () => {
    const [boxes] = allNamed(render('12'), 'View').filter((view) => view.props.accessibilityElementsHidden);
    expect(boxes.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('keeps the sms and email code autofill hints', () => {
    const [input] = allNamed(render(''), 'TextInput');
    expect([input.props.textContentType, input.props.autoComplete, input.props.keyboardType]).toEqual(['oneTimeCode', 'one-time-code', 'number-pad']);
  });
});

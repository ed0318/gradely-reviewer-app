import { describe, expect, it, vi } from 'vitest';

/** reviewer-adults-only-legal 9.2 point 1: the level step carries the consent line (Ed 21 Dec): one sentence, no tick, no field. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
// The real module reaches the network and secure storage; the step only needs the level list and the length limit.
vi.mock('@/api/educationLevel', () => import('@/api/educationLevelTypes'));
vi.mock('@/components/InfoNote', () => ({ InfoNote: Object.assign(() => null, { displayName: 'InfoNote' }) }));
vi.mock('@/features/preferences/components/ChoiceRow', () => ({ ChoiceRow: Object.assign(() => null, { displayName: 'ChoiceRow' }) }));

const { allNamed, callComponent, collectElements, nameOf, textOf } = await import('@/testing/elementTree');
const { EDUCATION_LEVELS } = await import('@/api/educationLevel');
const { OnboardingLevelStep } = await import('../components/onboarding/OnboardingLevelStep');

const CONSENT = 'We save this to your account to show you the right question templates. By picking one, you agree to that.';

function renderStep(educationLevel: string | null = null) {
  const onboarding = { educationLevel, levelOtherText: '', setEducationLevel: vi.fn(), setLevelOtherText: vi.fn() };
  return callComponent(OnboardingLevelStep, { onboarding } as never);
}

describe('the setup level step consent line', () => {
  it("shows the lawyer-approved sentence word for word", () => {
    const lines = allNamed(renderStep(), 'Text').filter((text) => textOf(text) === CONSENT);
    expect(lines).toHaveLength(1);
  });

  it('sits before the level choices, so it is read before one is picked', () => {
    const tree = renderStep();
    const elements = collectElements(tree);
    const consentAt = elements.findIndex((element) => nameOf(element) === 'Text' && textOf(element) === CONSENT);
    const choicesAt = elements.findIndex((element) => element.props.accessibilityRole === 'radiogroup');
    expect(consentAt).toBeGreaterThan(-1);
    expect(choicesAt).toBeGreaterThan(consentAt);
    expect(allNamed(tree, 'ChoiceRow')).toHaveLength(EDUCATION_LEVELS.length);
  });

  it('adds no tick, no switch and no field of its own (only the Other text box when Other is picked)', () => {
    expect(allNamed(renderStep(), 'Switch')).toHaveLength(0);
    expect(allNamed(renderStep(), 'TextInput')).toHaveLength(0);
    expect(allNamed(renderStep('other'), 'TextInput')).toHaveLength(1);
  });

  it('is plain text that scales with large text: no fixed height or line count', () => {
    const line = allNamed(renderStep(), 'Text').find((text) => textOf(text) === CONSENT)!;
    expect(line.props).not.toHaveProperty('numberOfLines');
    expect(line.props.style).not.toHaveProperty('height');
  });

  it('still shows with another level picked, and when Other is picked', () => {
    for (const level of ['other', EDUCATION_LEVELS[0]]) {
      expect(allNamed(renderStep(level), 'Text').map(textOf)).toContain(CONSENT);
    }
  });
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Collapsible', () => import('@/testing/componentStubs'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { GuideStepCard } = await import('../GuideStepCard');

const STEP = {
  title: 'Make a topic',
  summary: 'A topic is a set of questions. It is free.',
  todo: ['Go to Topics → New topic.', 'Tap Create topic.'],
  tip: 'Stays on this phone.',
  go: { label: 'Go to Topics', href: '/(tabs)/topics' as const },
};

describe('a guide step card', () => {
  it('shows the number, title and summary in the header, and reads them as one button label with the state on the fold', () => {
    const tree = callComponent(GuideStepCard, { step: STEP, number: 2 });
    const fold = allNamed(tree, 'Collapsible')[0];
    expect(fold.props.accessibilityLabel).toBe('Step 2, Make a topic. A topic is a set of questions. It is free.');
    expect(fold.props.minHeight).toBe(0);
    expect(textsIn(tree).slice(0, 3)).toEqual(['2', 'Make a topic', 'A topic is a set of questions. It is free.']);
  });

  it('keeps the number inside its circle at large text', () => {
    const tree = callComponent(GuideStepCard, { step: STEP, number: 16 });
    const numberText = allNamed(tree, 'Text').find((text) => text.props.maxFontSizeMultiplier !== undefined);
    expect(numberText?.props.maxFontSizeMultiplier).toBe(1.3);
  });

  it('starts open for step 1 only', () => {
    expect(allNamed(callComponent(GuideStepCard, { step: STEP, number: 1 }), 'Collapsible')[0].props.defaultOpen).toBe(true);
    expect(allNamed(callComponent(GuideStepCard, { step: STEP, number: 2 }), 'Collapsible')[0].props.defaultOpen).toBe(false);
  });

  it('hands the to-do to the list and the link to the go link, with the tip between', () => {
    const tree = callComponent(GuideStepCard, { step: STEP, number: 2 });
    expect(allNamed(tree, 'GuideTodoList')[0].props.lines).toEqual(STEP.todo);
    expect(textsIn(tree)).toContain('Stays on this phone.');
    expect(allNamed(tree, 'GuideGoLink')[0].props).toMatchObject({ label: 'Go to Topics', href: '/(tabs)/topics' });
  });

  it('leaves out the tip and the link when a step has none', () => {
    const tree = callComponent(GuideStepCard, { step: { title: 'T', summary: 'S', todo: ['One.'] }, number: 3 });
    expect(allNamed(tree, 'GuideGoLink')).toHaveLength(0);
    expect(allNamed(tree, 'Icon')).toHaveLength(0);
  });
});

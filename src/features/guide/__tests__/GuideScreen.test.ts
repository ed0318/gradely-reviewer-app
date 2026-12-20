import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));

vi.mock('@/features/guide/GuidePartSection', () => ({ GuidePartSection: Object.assign(() => null, { displayName: 'GuidePartSection' }) }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { default: GuideScreen } = await import('../../../../app/settings/guide');

describe('the How to use the Reviewer screen', () => {
  const tree = callComponent(GuideScreen, {});

  it('opens under the Settings back label with the step count in the eyebrow', () => {
    const header = allNamed(tree, 'PushedScreenHeader')[0];
    expect(header.props).toMatchObject({
      backLabel: 'Settings',
      eyebrow: '18 STEPS',
      title: 'How to use the Reviewer',
    });
  });

  it('draws the 6 parts, each starting where the one before ended', () => {
    const parts = allNamed(tree, 'GuidePartSection');
    expect(parts.map((part) => (part.props.part as { label: string }).label)).toEqual([
      'GET STARTED',
      'PRACTISE',
      'TAKE EXAMS',
      'STAY ON TRACK',
      'POINTS',
      'KEEP IT SAFE',
    ]);
    expect(parts.map((part) => part.props.stepsBefore)).toEqual([0, 5, 7, 10, 12, 16]);
  });

  it('ends with the line that points at the tour, not at a screen the app lacks', () => {
    expect(textsIn(tree)).toContain('Prefer to be shown? Settings → From Gradely → Take the tour.');
  });
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));

vi.mock('../GuideStepCard', () => ({ GuideStepCard: Object.assign(() => null, { displayName: 'GuideStepCard' }) }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { GuideTodoList } = await import('../GuideTodoList');
const { GuidePartSection } = await import('../GuidePartSection');

describe('the to-do list', () => {
  it('numbers each line 1., 2., 3.', () => {
    const tree = callComponent(GuideTodoList, { lines: ['First.', 'Second.', 'Third.'] });
    expect(textsIn(tree)).toEqual(['1.', 'First.', '2.', 'Second.', '3.', 'Third.']);
  });
});

describe('a part of the guide', () => {
  const part = { label: 'PRACTISE', steps: [{ title: 'A', summary: 'a', todo: ['x.'] }, { title: 'B', summary: 'b', todo: ['y.'] }] };

  it('shows its eyebrow, then its cards numbered on from the steps before it', () => {
    const tree = callComponent(GuidePartSection, { part, stepsBefore: 4 });
    expect(allNamed(tree, 'Eyebrow')[0].props.label).toBe('PRACTISE');
    expect(allNamed(tree, 'GuideStepCard').map((card) => card.props.number)).toEqual([5, 6]);
  });
});

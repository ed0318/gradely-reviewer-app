import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('../Card', () => import('@/testing/componentStubs'));
vi.mock('../EmptyState', () => import('@/testing/componentStubs'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { HomeSectionEmpty } = await import('../HomeSectionEmpty');

describe('HomeSectionEmpty', () => {
  it('is one accessible element reading the title and the line together, with the inline panel inside and no button', () => {
    const tree = callComponent(HomeSectionEmpty, { icon: 'topics', title: 'No topics yet', body: 'Make a topic above and it shows up here.' });
    const group = allNamed(tree, 'View')[0];
    expect(group.props.accessible).toBe(true);
    expect(group.props.accessibilityLabel).toBe('No topics yet. Make a topic above and it shows up here.');
    const panel = allNamed(tree, 'EmptyState')[0];
    expect(panel.props.inline).toBe(true);
    expect(panel.props.title).toBe('No topics yet');
    expect(allNamed(tree, 'Button')).toHaveLength(0);
  });
});

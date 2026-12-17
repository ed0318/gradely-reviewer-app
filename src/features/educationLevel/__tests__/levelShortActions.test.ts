import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/features/points/earnPointsSwitch', () => ({ isEarnPointsOn: true }));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { LevelShortActions } = await import('../components/LevelShortActions');

describe('the level modal when the balance is short', () => {
  it('stacks Buy points (where Yes would be), Earn points, then No, each its own full-width row', () => {
    const tree = callComponent(LevelShortActions, { onGetPoints: vi.fn(), onNo: vi.fn(), isBusy: false });
    const labels = allNamed(tree, 'Pressable').map((button) => button.props.accessibilityLabel);
    expect(labels).toEqual(['Buy points', 'Earn points', 'No']);
  });
});

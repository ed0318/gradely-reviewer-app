import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Bone', () => ({ Bone: Object.assign(() => null, { displayName: 'Bone' }) }));

const { allNamed, textsIn } = await import('@/testing/elementTree');
const { WeakSpotsSkeleton } = await import('../components/WeakSpotsSkeleton');

const heights = (tree: unknown) => allNamed(tree, 'Bone').map((bone) => bone.props.height);

describe('WeakSpotsSkeleton', () => {
  it('holds the TOPIC label, a 54 high field bone and the scope bone on the first load', () => {
    const tree = WeakSpotsSkeleton({ showScopeBone: true, label: 'Loading weak spots' });
    expect(textsIn(tree)).toEqual(['TOPIC']);
    expect(heights(tree).slice(0, 2)).toEqual([54, 10]);
  });

  it('holds none of them once the real field is above it', () => {
    const tree = WeakSpotsSkeleton({ showScopeBone: false, label: 'Loading weak spots from Geometry' });
    expect(textsIn(tree)).toEqual([]);
    expect(heights(tree)).not.toContain(54);
  });
});

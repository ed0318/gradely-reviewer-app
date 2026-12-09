import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: null }));
vi.mock('@/components/season/SeasonSpot', () => ({ SeasonSpot: () => null }));
vi.mock('../Button', () => import('@/testing/componentStubs'));
vi.mock('../Icon', () => import('@/testing/componentStubs'));
vi.mock('../AnnouncedNote', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { EmptyStateWithAction } = await import('../EmptyStateWithAction');

const base = { icon: 'wifi' as const, title: "You're offline", subtitle: 'Connect and try again.', actionLabel: 'Try again', onAction: vi.fn() };
const render = (extra: Record<string, unknown> = {}) => callComponent(EmptyStateWithAction, { ...base, ...extra });

describe('EmptyStateWithAction', () => {
  it('says the message and puts the button in the same centred group, not pinned to the bottom', () => {
    const tree = render();
    expect(textsIn(tree)).toEqual(["You're offline", 'Connect and try again.']);
    const [root] = allNamed(tree, 'View');
    const style = root.props.style as Record<string, unknown>;
    expect(style).toMatchObject({ flex: 1, justifyContent: 'center', alignItems: 'center' });
    // One button, a direct child of the same centred root as the words.
    expect(allNamed(tree, 'Button')).toHaveLength(1);
    expect((root.props.children as unknown[]).length).toBe(3);
  });

  it('the button is the outline Try again; pressing it calls onAction', () => {
    const onAction = vi.fn();
    const [button] = allNamed(render({ onAction }), 'Button');
    expect(button.props).toMatchObject({ label: 'Try again', variant: 'outline', isBusy: false });
    (button.props.onPress as () => void)();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('shows the busy spinner state on the button while the action runs', () => {
    const [button] = allNamed(render({ isActionBusy: true }), 'Button');
    expect(button.props.isBusy).toBe(true);
  });

  it('shows the note only when given one, inside a live region so it is announced', () => {
    expect(allNamed(render(), 'AnnouncedNote')).toHaveLength(0);
    const tree = render({ note: { icon: 'wifi', text: 'Still no connection.' } });
    // AnnouncedNote is the danger InfoNote that VoiceOver also reads aloud (own test).
    const [note] = allNamed(tree, 'AnnouncedNote');
    expect(note.props).toMatchObject({ text: 'Still no connection.', icon: 'wifi' });
    expect(allNamed(tree, 'View').some((view) => view.props.accessibilityLiveRegion === 'polite')).toBe(true);
  });
});

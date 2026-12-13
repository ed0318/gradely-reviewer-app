import { describe, expect, it, vi } from 'vitest';

/** Device pass, 12 Dec: "Account deleted" was missing from the VoiceOver tree. It is modal to a screen reader and read as an alert. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => ({ IOS: false, IOS_DIM: {}, PRESS_CLIP: {}, RIPPLE: {}, RIPPLE_ON_PRIMARY: {} }));
vi.mock('../Icon', () => import('@/testing/componentStubs'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { NoticeModal } = await import('../NoticeModal');

const render = () => callComponent(NoticeModal, { visible: true, title: 'Account deleted', body: 'ana@example.com is gone.', actionLabel: 'Log out', onAction: vi.fn() });

describe('NoticeModal for a screen reader', () => {
  it('traps the reader in the card, so the screen under it is out of reach', () => {
    expect(allNamed(render(), 'View').some((view) => view.props.accessibilityViewIsModal === true)).toBe(true);
  });

  it('reads the title and body once, as an assertive alert', () => {
    const [alert] = allNamed(render(), 'View').filter((view) => view.props.accessibilityRole === 'alert');
    expect(alert.props.accessible).toBe(true);
    expect(alert.props.accessibilityLabel).toBe('Account deleted. ana@example.com is gone.');
    expect(alert.props.accessibilityLiveRegion).toBe('assertive');
  });

  it('leaves the button reachable beside the alert, not inside it', () => {
    const tree = render();
    const [alert] = allNamed(tree, 'View').filter((view) => view.props.accessibilityRole === 'alert');
    expect(allNamed(alert, 'Pressable')).toHaveLength(0);
    const [button] = allNamed(tree, 'Pressable');
    expect(button.props.accessibilityRole).toBe('button');
  });
});

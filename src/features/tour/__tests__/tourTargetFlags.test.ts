import { describe, expect, it, vi } from 'vitest';

/** The `TourTarget` flags: which wrapper it picks, what it hands on, and that a disabled target never counts as in front. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../FocusGatedTourTarget', () => ({ FocusGatedTourTarget: Object.assign(() => null, { displayName: 'FocusGatedTourTarget' }) }));
vi.mock('../TourTargetView', () => ({ TourTargetView: Object.assign(() => null, { displayName: 'TourTargetView' }) }));

const { callComponent } = await import('@/testing/elementTree');
const { TourTarget } = await import('../TourTarget');

const rendered = (props: Record<string, unknown>) =>
  callComponent(TourTarget as never, { id: 'topics.new', children: null, ...props }) as unknown as { type: { displayName: string }; props: Record<string, unknown> };

describe('TourTarget', () => {
  it('is gated on its screen being in front by default, and hands on the slop and the enabled flag', () => {
    const element = rendered({ hitSlop: 6 });
    expect(element.type.displayName).toBe('FocusGatedTourTarget');
    expect(element.props).toMatchObject({ id: 'topics.new', hitSlop: 6, isEnabled: true });
  });

  it('is on unless it is turned off, and turned off it stays a wrapper (no remount)', () => {
    const element = rendered({ isEnabled: false });
    expect(element.type.displayName).toBe('FocusGatedTourTarget');
    expect(element.props.isEnabled).toBe(false);
  });

  it('skips the focus gate for the tab bar, which is always in front on a tab screen', () => {
    const element = rendered({ isFocusGated: false, hitSlop: { top: 4 } });
    expect(element.type.displayName).toBe('TourTargetView');
    expect(element.props).toMatchObject({ isFocused: true, hitSlop: { top: 4 } });
  });

  it('a disabled tab-bar style target is never in front', () => {
    expect(rendered({ isFocusGated: false, isEnabled: false }).props.isFocused).toBe(false);
  });
});

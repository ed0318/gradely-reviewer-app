import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (T-A8): the confetti itself. Reduced motion draws nothing; otherwise about 40 pieces that touches pass
 * through, gone after the burst, with its timer cleared when Results goes first.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
const held = vi.hoisted(() => ({ isReducedMotion: false }));
vi.mock('react-native-reanimated', () => ({ useReducedMotion: () => held.isReducedMotion }));
vi.mock('../components/ConfettiPiece', () => ({ ConfettiPiece: Object.assign(() => null, { displayName: 'ConfettiPiece' }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { ConfettiBurst } = await import('../components/ConfettiBurst');

const drawBurst = () => renderHook(() => callComponent(ConfettiBurst, {}));

beforeEach(() => {
  vi.useFakeTimers();
  held.isReducedMotion = false;
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('ConfettiBurst', () => {
  it('draws nothing when the phone asks for reduced motion', () => {
    held.isReducedMotion = true;
    expect(drawBurst().result).toBeNull();
  });

  it('draws 40 pieces in a layer that touches pass through and screen readers skip', () => {
    const tree = drawBurst().result;
    const [layer] = allNamed(tree, 'View');
    expect(layer.props.pointerEvents).toBe('none');
    expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(allNamed(tree, 'ConfettiPiece')).toHaveLength(40);
  });

  it('plays once and leaves nothing behind (gone by 3.2 s)', () => {
    const burst = drawBurst();
    vi.advanceTimersByTime(2500);
    expect(burst.result).not.toBeNull();
    vi.advanceTimersByTime(800);
    expect(burst.result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears its timer when Results goes first, and sets nothing after', () => {
    const burst = drawBurst();
    burst.unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(burst.setsAfterUnmount).toBe(0);
  });
});

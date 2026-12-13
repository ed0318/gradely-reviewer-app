import { describe, expect, it, vi } from 'vitest';

vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('../useLayout', () => ({ useSystemInsets: vi.fn(() => ({ top: 0, bottom: 24 })) }));

const { floatingBottomOffset, useFloatingBottom } = await import('../useFloatingBottom');
const { useSystemInsets } = await import('../useLayout');

describe('floatingBottomOffset', () => {
  it('is the system bar, plus the footer gap, plus 8 of lift', () => {
    expect(floatingBottomOffset(24, 12)).toBe(44);
  });

  it('on Android with three buttons (48 inset, gap 12) clears the whole bar: 68', () => {
    expect(floatingBottomOffset(48, 12)).toBe(68);
  });

  it('on Android with no bar to speak of (0 inset, gap 12) still floats 20 above the edge', () => {
    expect(floatingBottomOffset(0, 12)).toBe(20);
  });

  it('on iOS (inset 0 from useSystemInsets, gap 26) is 34, the height of the home indicator zone', () => {
    expect(floatingBottomOffset(0, 26)).toBe(34);
  });

  it('grows one for one with the inset and with the gap', () => {
    expect(floatingBottomOffset(10, 12) - floatingBottomOffset(9, 12)).toBe(1);
    expect(floatingBottomOffset(10, 13) - floatingBottomOffset(10, 12)).toBe(1);
  });
});

describe('useFloatingBottom', () => {
  it('reads the system inset and the theme footer gap', () => {
    // The theme stub reads every size as 8.
    expect(useFloatingBottom()).toBe(24 + 8 + 8);
    expect(useSystemInsets).toHaveBeenCalled();
  });
});

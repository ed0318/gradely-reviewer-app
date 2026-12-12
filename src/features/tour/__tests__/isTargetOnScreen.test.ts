import { describe, expect, it } from 'vitest';
import { isTargetOnScreen, tabBarCover } from '../isTargetOnScreen';

const WINDOW = { width: 390, height: 844 };

describe('a target the spotlight can point at', () => {
  it('is one whose centre is inside the window', () => {
    expect(isTargetOnScreen({ x: 20, y: 100, width: 120, height: 44 }, WINDOW)).toBe(true);
    // Partly under the edge, but its middle is still on screen.
    expect(isTargetOnScreen({ x: 300, y: 780, width: 160, height: 100 }, WINDOW)).toBe(true);
  });

  it('is not one scrolled below, above or beside the window', () => {
    expect(isTargetOnScreen({ x: 20, y: 900, width: 350, height: 60 }, WINDOW)).toBe(false);
    expect(isTargetOnScreen({ x: 20, y: -120, width: 350, height: 60 }, WINDOW)).toBe(false);
    expect(isTargetOnScreen({ x: 420, y: 100, width: 120, height: 44 }, WINDOW)).toBe(false);
  });
});

describe('a target behind the tab bar (W3)', () => {
  it('counts as missing when its centre is under the bar', () => {
    expect(isTargetOnScreen({ x: 20, y: 790, width: 350, height: 40 }, WINDOW, 83)).toBe(false);
    expect(isTargetOnScreen({ x: 20, y: 700, width: 350, height: 40 }, WINDOW, 83)).toBe(true);
  });

  it('is covered by the bar on a tab screen only, and never for a tab itself', () => {
    expect(tabBarCover('/points', 'points.send', 83)).toBe(83);
    expect(tabBarCover('/points', 'tab.points', 83)).toBe(0);
    expect(tabBarCover('/points/buy', 'nav.back', 83)).toBe(0);
    expect(tabBarCover('/settings', 'settings.backup', 83)).toBe(0);
  });
});

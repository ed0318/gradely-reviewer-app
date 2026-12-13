import { describe, expect, it } from 'vitest';
import { isRingInsideScreen, isTargetOnScreen, RING_REACH, tabBarCover } from '../isTargetOnScreen';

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
    expect(tabBarCover('/exams', 'exams.new', 83)).toBe(83);
    expect(tabBarCover('/exams', 'tab.exams', 83)).toBe(0);
    // Points is a pushed screen: no tab bar under it.
    expect(tabBarCover('/points', 'points.send', 83)).toBe(0);
    expect(tabBarCover('/points/buy', 'nav.back', 83)).toBe(0);
    expect(tabBarCover('/settings', 'settings.backup', 83)).toBe(0);
  });
});

describe('the ring around a target stays inside the safe area (device pass 12 Dec, step 10)', () => {
  const INSET = 24;

  it('reaches RING_REACH past the target: 6 of padding and the ring itself', () => {
    expect(RING_REACH).toBe(9);
  });

  it('fails for a target whose ring would touch the bottom edge, though its centre is on screen', () => {
    const rect = { x: 20, y: 780, width: 350, height: 56 };
    expect(isTargetOnScreen(rect, WINDOW)).toBe(true);
    expect(isRingInsideScreen(rect, WINDOW, 0, 0)).toBe(false);
  });

  it('keeps clear of the system bar at the bottom, and of the tab bar when it covers more', () => {
    const rect = { x: 20, y: 760, width: 350, height: 56 };
    expect(isRingInsideScreen(rect, WINDOW, 0, 0)).toBe(true);
    expect(isRingInsideScreen(rect, WINDOW, 0, INSET)).toBe(false);
    expect(isRingInsideScreen({ x: 20, y: 700, width: 350, height: 40 }, WINDOW, 83, INSET)).toBe(true);
    expect(isRingInsideScreen({ x: 20, y: 740, width: 350, height: 40 }, WINDOW, 83, INSET)).toBe(false);
  });
});

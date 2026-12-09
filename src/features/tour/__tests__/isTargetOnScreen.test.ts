import { describe, expect, it } from 'vitest';
import { isTargetOnScreen } from '../isTargetOnScreen';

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

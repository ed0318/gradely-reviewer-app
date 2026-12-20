import { describe, expect, it } from 'vitest';
import { pickInspirationTextSize } from '../pickInspirationTextSize';

describe('pickInspirationTextSize', () => {
  it.each([
    [1, 28, 39],
    [70, 28, 39],
    [71, 24, 34],
    [140, 24, 34],
    [141, 21, 30],
    [200, 21, 30],
    [201, 18, 26],
    [250, 18, 26],
  ])('uses the ladder row for %i characters on a 390 pt phone', (characterCount, fontSize, lineHeight) => {
    expect(pickInspirationTextSize(characterCount, 390)).toEqual({ fontSize, lineHeight });
  });

  it('scales down on a narrower phone and rounds to half points', () => {
    // 360 / 390 = 0.923: 28 -> 25.85 -> 26, 39 -> 36 -> 36
    expect(pickInspirationTextSize(60, 360)).toEqual({ fontSize: 26, lineHeight: 36 });
  });

  it('never scales up on a wider screen', () => {
    expect(pickInspirationTextSize(60, 820)).toEqual({ fontSize: 28, lineHeight: 39 });
  });
});

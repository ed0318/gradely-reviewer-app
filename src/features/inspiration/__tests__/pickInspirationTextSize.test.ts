import { describe, expect, it } from 'vitest';
import { pickInspirationTextSize } from '../pickInspirationTextSize';

describe('pickInspirationTextSize', () => {
  it.each([
    [1, 36, 46],
    [70, 36, 46],
    [71, 30, 39],
    [140, 30, 39],
    [141, 26, 34],
    [200, 26, 34],
    [201, 22, 29],
    [250, 22, 29],
  ])('uses the ladder row for %i characters on a 390 pt phone', (characterCount, fontSize, lineHeight) => {
    expect(pickInspirationTextSize(characterCount, 390)).toEqual({ fontSize, lineHeight });
  });

  it('scales down on a narrower phone and rounds to half points', () => {
    // 360 / 390 = 0.923: 36 -> 33.23 -> 33, 46 -> 42.46 -> 42.5
    expect(pickInspirationTextSize(60, 360)).toEqual({ fontSize: 33, lineHeight: 42.5 });
  });

  it('never scales up on a wider screen', () => {
    expect(pickInspirationTextSize(60, 820)).toEqual({ fontSize: 36, lineHeight: 46 });
  });
});

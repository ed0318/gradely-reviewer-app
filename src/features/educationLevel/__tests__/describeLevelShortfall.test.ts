import { describe, expect, it } from 'vitest';

import { describeLevelShortfall } from '../levelShortfall';
import { LEVEL_WORDS } from '../levelWords';

describe('describeLevelShortfall', () => {
  it('is how many units are missing when the balance is below the price', () => {
    expect(describeLevelShortfall(200, 144, false)).toBe(56);
  });

  it('is 0 when the balance covers it, or is not known yet', () => {
    expect(describeLevelShortfall(200, 200, false)).toBe(0);
    expect(describeLevelShortfall(200, 900, false)).toBe(0);
    expect(describeLevelShortfall(200, null, false)).toBe(0);
  });

  it('trusts the server when it refused for points: the whole price if no balance is held, never 0', () => {
    expect(describeLevelShortfall(200, null, true)).toBe(200);
    expect(describeLevelShortfall(200, 900, true)).toBe(1);
  });

  it('is said in points in the modal title', () => {
    expect(LEVEL_WORDS.shortTitle(56)).toBe('You need 14 more points');
    expect(LEVEL_WORDS.shortBody(200, 144)).toBe('Changing your level costs 50 points. You have 36.');
  });
});

import { describe, expect, it } from 'vitest';
import { resolveEarnPointsOn } from '../earnPointsSwitch';

describe('resolveEarnPointsOn', () => {
  it('is on only for the exact string "true"', () => {
    expect(resolveEarnPointsOn('true')).toBe(true);
  });

  it('is off for "false"', () => {
    expect(resolveEarnPointsOn('false')).toBe(false);
  });

  it('is off when missing or empty', () => {
    expect(resolveEarnPointsOn(undefined)).toBe(false);
    expect(resolveEarnPointsOn('')).toBe(false);
  });

  it('is off for anything else, including other spellings of yes', () => {
    for (const garbage of ['1', 'yes', 'on', 'TRUE', 'True', ' true', 'true ', 'null', 'undefined']) {
      expect(resolveEarnPointsOn(garbage)).toBe(false);
    }
  });
});

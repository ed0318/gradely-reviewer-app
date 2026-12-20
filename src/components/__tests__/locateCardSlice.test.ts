import { describe, expect, it } from 'vitest';
import { locateCardSlice } from '../locateCardSlice';

describe('locateCardSlice', () => {
  it('marks the first and the last of several rows, and none in the middle', () => {
    expect(locateCardSlice(0, 3)).toEqual({ isFirst: true, isLast: false });
    expect(locateCardSlice(1, 3)).toEqual({ isFirst: false, isLast: false });
    expect(locateCardSlice(2, 3)).toEqual({ isFirst: false, isLast: true });
  });

  it('makes a single row both first and last', () => {
    expect(locateCardSlice(0, 1)).toEqual({ isFirst: true, isLast: true });
  });

  it('does not close the card on the last loaded row while more rows remain', () => {
    expect(locateCardSlice(2, 3, true)).toEqual({ isFirst: false, isLast: false });
    expect(locateCardSlice(0, 1, true)).toEqual({ isFirst: true, isLast: false });
  });
});

import { describe, expect, it } from 'vitest';
import { findStripCardWidth, STRIP_CARD_WIDTH } from '../stripCardWidth';

describe('findStripCardWidth', () => {
  it('keeps gradely-app\'s 148 where two cards and a sliver fit', () => {
    expect(findStripCardWidth(371)).toBe(STRIP_CARD_WIDTH);
  });

  it('slims the cards on a narrow phone so a sliver of the third stays visible', () => {
    const width = findStripCardWidth(280);
    expect(width).toBeLessThan(STRIP_CARD_WIDTH);
    expect(width * 2 + 20 + 24).toBeLessThanOrEqual(280);
  });

  it('never goes below a readable card', () => {
    expect(findStripCardWidth(100)).toBe(112);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_HIT_SLOP, BACK_HIT_SLOP, BAR_ACTION_HIT_SLOP, PILL_HIT_SLOP } from '@/components/touchSlop';
import { hitSlopStyle, insetRect, NO_SLOP, resolveHitSlop } from '../tourHitSlop';

describe('the slop a tour wrapper makes room for (W1)', () => {
  it('reads a number as every side and an object as the sides it names', () => {
    expect(resolveHitSlop(6)).toEqual({ top: 6, right: 6, bottom: 6, left: 6 });
    expect(resolveHitSlop({ top: 10, left: 8 })).toEqual({ top: 10, right: 0, bottom: 0, left: 8 });
    expect(resolveHitSlop(undefined)).toBe(NO_SLOP);
  });

  it('pads by the slop and takes the space back with a negative margin, so the layout does not move', () => {
    expect(hitSlopStyle(resolveHitSlop({ top: 10, right: 8, bottom: 4, left: 6 }))).toEqual({
      paddingTop: 10,
      paddingRight: 8,
      paddingBottom: 4,
      paddingLeft: 6,
      marginTop: -10,
      marginRight: -8,
      marginBottom: -4,
      marginLeft: -6,
    });
  });

  it('adds nothing for a wrapper with no slop, so the tab bar and the cards are drawn as they were', () => {
    expect(hitSlopStyle(NO_SLOP)).toBeNull();
  });

  it('gives the control back its own rectangle out of the wrapper, so the hole is cut around the control', () => {
    expect(insetRect({ x: 4, y: 40, width: 72, height: 62 }, resolveHitSlop(10))).toEqual({ x: 14, y: 50, width: 52, height: 42 });
  });
});

describe('every wrapped control still has a touch area of 44 pt or more', () => {
  const reach = (drawn: number, slop: number) => drawn + slop * 2;
  it('Back: drawn 40, slop 10 each side', () => expect(reach(40, BACK_HIT_SLOP)).toBeGreaterThanOrEqual(44));
  it('the bar action (topic menu): drawn 40, slop 10 each side', () => expect(reach(40, BAR_ACTION_HIT_SLOP)).toBeGreaterThanOrEqual(44));
  it('a pill: drawn 38, slop 6 each side', () => expect(reach(38, PILL_HIT_SLOP)).toBeGreaterThanOrEqual(44));
  it('the picture: drawn 40, slop 10 above and 4 below', () => expect(40 + ACCOUNT_HIT_SLOP.top + ACCOUNT_HIT_SLOP.bottom).toBeGreaterThanOrEqual(44));
});

describe('the slop constants match the controls they describe', () => {
  // PrimaryPill is shared with gradely-app and must stay identical to it, so it keeps its literal; this catches the two drifting apart.
  it('PrimaryPill reaches PILL_HIT_SLOP past its drawing', () => {
    const source = readFileSync(`${__dirname}/../../../components/PrimaryPill.tsx`, 'utf8');
    expect(source).toContain(`hitSlop={${PILL_HIT_SLOP}}`);
  });
});

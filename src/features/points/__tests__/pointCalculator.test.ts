import { describe, expect, it } from 'vitest';
import { cleanItemsText, countItemsInPack, describeItemsAsPoints, formatPesos, parseItemsText, stepItems } from '../pointCalculator';

describe('the items → points calculator', () => {
  it('turns items into points at 0.25 each, in whole units', () => {
    expect(describeItemsAsPoints(30)).toBe('7.5');
    expect(describeItemsAsPoints(1)).toBe('0.25');
    expect(describeItemsAsPoints(3)).toBe('0.75');
    expect(describeItemsAsPoints(100)).toBe('25');
    expect(describeItemsAsPoints(0)).toBe('0');
  });

  it('says how many items a pack pays for: the 200-point pack is 800 items', () => {
    expect(countItemsInPack(50 * 4)).toBe(200);
    expect(countItemsInPack(200 * 4)).toBe(800);
    expect(countItemsInPack(375 * 4)).toBe(1_500);
  });

  it('keeps typed text to three digits and a number to the most an exam holds', () => {
    expect(cleanItemsText('1a2b3c4')).toBe('123');
    expect(parseItemsText('')).toBe(0);
    expect(parseItemsText('45')).toBe(45);
    expect(parseItemsText('999')).toBe(100);
  });

  it('steps one item at a time, between 1 and 100', () => {
    expect(stepItems(30, 1)).toBe(31);
    expect(stepItems(1, -1)).toBe(1);
    expect(stepItems(100, 1)).toBe(100);
    expect(stepItems(0, 1)).toBe(1);
  });

  it('writes prices from centavos without floats', () => {
    expect(formatPesos(14_900)).toBe('₱149');
    expect(formatPesos(24_900)).toBe('₱249');
    expect(formatPesos(124_900)).toBe('₱1,249');
    expect(formatPesos(14_950)).toBe('₱149.50');
    expect(formatPesos(14_905)).toBe('₱149.05');
  });
});

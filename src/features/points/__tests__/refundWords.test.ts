import { describe, expect, it } from 'vitest';
import { describeBalanceSpoken, describeClawbackTitle, describePurchaseCoveredDebt, describeRefundTitle, isBalanceBelowZero } from '../refundWords';

describe('refund words', () => {
  it('knows a balance below zero only when the server reported one', () => {
    expect([null, 0, 1, -1].map(isBalanceBelowZero)).toEqual([false, false, false, true]);
  });

  it('reads a balance below zero aloud from its absolute value: "point" only for exactly 1', () => {
    expect(describeBalanceSpoken(-4)).toBe('Minus 1 point');
    expect(describeBalanceSpoken(-120)).toBe('Minus 30 points');
    expect(describeBalanceSpoken(-161)).toBe('Minus 40.25 points');
    expect(describeBalanceSpoken(-1)).toBe('Minus 0.25 points');
    expect(describeBalanceSpoken(48)).toBe('12 points');
    expect(describeBalanceSpoken(4)).toBe('1 point');
  });

  it('writes the refund and take-back titles with quarter points', () => {
    expect(describeRefundTitle(4)).toBe('Purchase refunded · 1 point');
    expect(describeRefundTitle(1)).toBe('Purchase refunded · 0.25 points');
    expect(describeRefundTitle(null)).toBe('Purchase refunded');
    expect(describeClawbackTitle('Ana R.')).toBe('Taken back · purchase by Ana R. was refunded');
    expect(describeClawbackTitle(null)).toBe('Taken back · purchase by a deleted account was refunded');
  });

  it('works out what a purchase covered from the row alone: min(units, −before)', () => {
    expect(describePurchaseCoveredDebt(200, 80)).toBe('Bought 50 points · 30 points covered what was below zero');
    expect(describePurchaseCoveredDebt(200, -100)).toBe('Bought 50 points · 50 points covered what was below zero');
    expect(describePurchaseCoveredDebt(4, 3)).toBe('Bought 1 point · 0.25 points covered what was below zero');
    expect(describePurchaseCoveredDebt(200, 200)).toBeNull();
  });
});

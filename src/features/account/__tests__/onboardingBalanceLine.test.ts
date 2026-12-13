import { describe, expect, it } from 'vitest';
import { describeOnboardingBalance } from '../onboardingBalanceLine';

describe('describeOnboardingBalance', () => {
  it('says points and exam items from the balance', () => {
    expect(describeOnboardingBalance(32)).toBe('You have 8 points, enough for 32 exam items.');
  });

  it('uses the singular for exactly 1 point', () => {
    expect(describeOnboardingBalance(4)).toBe('You have 1 point, enough for 4 exam items.');
  });

  it('handles a quarter point and one item', () => {
    expect(describeOnboardingBalance(1)).toBe('You have 0.25 points, enough for 1 exam item.');
    expect(describeOnboardingBalance(6)).toBe('You have 1.5 points, enough for 6 exam items.');
  });

  it('skips the line when the balance is unknown, zero or below zero', () => {
    expect(describeOnboardingBalance(null)).toBeNull();
    expect(describeOnboardingBalance(0)).toBeNull();
    expect(describeOnboardingBalance(-8)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { BALANCE_FRESH_MS, FOREGROUND_CHECK_MIN_GAP_MS, hasBalanceChangedSince, shouldCheckPurchases, shouldReadBalanceOnFocus } from '../balanceFreshness';

describe('shouldReadBalanceOnFocus', () => {
  const now = 1_800_000_000_000;
  it('reads when no server answer has set the balance', () => {
    expect(shouldReadBalanceOnFocus(null, now)).toBe(true);
  });
  it('does not read within 60 s of a server answer, and reads after', () => {
    expect(shouldReadBalanceOnFocus(now - 1_000, now)).toBe(false);
    expect(shouldReadBalanceOnFocus(now - BALANCE_FRESH_MS, now)).toBe(false);
    expect(shouldReadBalanceOnFocus(now - BALANCE_FRESH_MS - 1, now)).toBe(true);
  });
});

describe('hasBalanceChangedSince', () => {
  it('is true only when the balance differs from the one the page loaded with', () => {
    expect(hasBalanceChangedSince(568, 568)).toBe(false);
    expect(hasBalanceChangedSince(568, 538)).toBe(true);
    expect(hasBalanceChangedSince(null, null)).toBe(false);
    expect(hasBalanceChangedSince(null, 40)).toBe(true);
  });
});

describe('shouldCheckPurchases', () => {
  const now = 1_800_000_000_000;
  it('always checks at app open, even right after a check', () => {
    expect(shouldCheckPurchases(now - 1_000, now, true)).toBe(true);
  });
  it('on coming back to the front, waits ten minutes since the last check', () => {
    expect(shouldCheckPurchases(now - 60_000, now, false)).toBe(false);
    expect(shouldCheckPurchases(now - FOREGROUND_CHECK_MIN_GAP_MS + 1, now, false)).toBe(false);
    expect(shouldCheckPurchases(now - FOREGROUND_CHECK_MIN_GAP_MS, now, false)).toBe(true);
    expect(shouldCheckPurchases(0, now, false)).toBe(true);
  });
});

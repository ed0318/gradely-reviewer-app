import { describe, expect, it } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { DEFAULT_INSPIRATION_PREFS, parsePreferences } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import { RESUME_AFTER_MS, shouldShowInspiration } from '../shouldShowInspiration';

const NOON = manilaEpoch(2026, 12, 18, 12, 0);
const COLD = { kind: 'cold_launch', awayMs: 0 } as const;
const prefs = (change: Partial<InspirationPrefs> = {}): InspirationPrefs => ({ ...DEFAULT_INSPIRATION_PREFS, ...change });

describe('shouldShowInspiration', () => {
  it('shows the first open of a Manila day ', () => {
    expect(shouldShowInspiration(prefs(), COLD, NOON, false)).toBe(true);
    expect(shouldShowInspiration(prefs({ lastShownDay: '2026-12-17' }), COLD, NOON, false)).toBe(true);
  });

  it('does not show a second time the same Manila day, on a cold launch, a sign-in or a long return', () => {
    const shown = prefs({ lastShownDay: '2026-12-18' });
    expect(shouldShowInspiration(shown, COLD, NOON, false)).toBe(false);
    expect(shouldShowInspiration(shown, { kind: 'sign_in', awayMs: 0 }, NOON, false)).toBe(false);
    expect(shouldShowInspiration(shown, { kind: 'resume', awayMs: 5 * RESUME_AFTER_MS }, NOON, false)).toBe(false);
  });

  it('moves to the next day at Manila midnight, not the phone\'s', () => {
    const shown = prefs({ lastShownDay: '2026-12-18' });
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 18, 23, 59), false)).toBe(false);
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 19, 0, 0), false)).toBe(true);
    // 23:30 on the 18th in Manila is already the 18th's evening in New York (the test phone's zone) and the 19th nowhere.
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 18, 23, 30), false)).toBe(false);
  });

  it('shows at most once per Manila day, whatever else the old file said', () => {
    // A file from before the "how often" choice may still say every_open; it is not read.
    const old = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, frequency: 'every_open', lastShownDay: '2026-12-18' } })).inspiration;
    expect(shouldShowInspiration(old, COLD, NOON, false)).toBe(false);
    expect(shouldShowInspiration(old, { kind: 'sign_in', awayMs: 0 }, NOON, false)).toBe(false);
    expect(shouldShowInspiration(old, { kind: 'resume', awayMs: RESUME_AFTER_MS }, NOON, false)).toBe(false);
  });

  it('a return after 30 minutes or more shows on a new day only', () => {
    expect(shouldShowInspiration(prefs({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: RESUME_AFTER_MS }, NOON, false)).toBe(true);
    expect(shouldShowInspiration(prefs({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: RESUME_AFTER_MS - 1 }, NOON, false)).toBe(false);
  });

  it('a return under 30 minutes never shows, even on a new day', () => {
    expect(shouldShowInspiration(prefs({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: 60_000 }, NOON, false)).toBe(false);
  });

  it('never shows while the tour runs, and never when it is off', () => {
    expect(shouldShowInspiration(prefs(), COLD, NOON, true)).toBe(false);
    expect(shouldShowInspiration(prefs({ isOn: false }), COLD, NOON, false)).toBe(false);
  });
});

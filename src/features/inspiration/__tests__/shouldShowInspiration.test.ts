import { describe, expect, it } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { DEFAULT_INSPIRATION_PREFS, parsePreferences } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import { RESUME_AFTER_MS, shouldShowInspiration } from '../shouldShowInspiration';

const NOON = manilaEpoch(2026, 12, 18, 12, 0);
const COLD = { kind: 'cold_launch', awayMs: 0 } as const;
const SIGN_IN = { kind: 'sign_in', awayMs: 0 } as const;
const prefs = (change: Partial<InspirationPrefs> = {}): InspirationPrefs => ({ ...DEFAULT_INSPIRATION_PREFS, ...change });
const onceADay = (change: Partial<InspirationPrefs> = {}): InspirationPrefs => prefs({ showMode: 'once_a_day', ...change });

describe('shouldShowInspiration: every open (the default)', () => {
  it('is the default choice', () => {
    expect(DEFAULT_INSPIRATION_PREFS.showMode).toBe('every_open');
  });

  it('shows at every cold launch, sign-in and long return, even the same Manila day', () => {
    const shown = prefs({ lastShownDay: '2026-12-18' });
    expect(shouldShowInspiration(shown, COLD, NOON, false)).toBe(true);
    expect(shouldShowInspiration(shown, SIGN_IN, NOON, false)).toBe(true);
    expect(shouldShowInspiration(shown, { kind: 'resume', awayMs: RESUME_AFTER_MS }, NOON, false)).toBe(true);
    expect(shouldShowInspiration(prefs(), COLD, NOON, false)).toBe(true);
  });

  it('still ignores a return under 30 minutes', () => {
    expect(shouldShowInspiration(prefs(), { kind: 'resume', awayMs: RESUME_AFTER_MS - 1 }, NOON, false)).toBe(false);
  });

  it('is what an old file with no choice (or an odd one) gives', () => {
    const old = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, showMode: 'weekly', lastShownDay: '2026-12-18' } })).inspiration;
    expect(shouldShowInspiration(old, COLD, NOON, false)).toBe(true);
  });
});

describe('shouldShowInspiration: once a day', () => {
  it('shows the first open of a Manila day', () => {
    expect(shouldShowInspiration(onceADay(), COLD, NOON, false)).toBe(true);
    expect(shouldShowInspiration(onceADay({ lastShownDay: '2026-12-17' }), COLD, NOON, false)).toBe(true);
  });

  it('does not show a second time the same Manila day, on a cold launch, a sign-in or a long return', () => {
    const shown = onceADay({ lastShownDay: '2026-12-18' });
    expect(shouldShowInspiration(shown, COLD, NOON, false)).toBe(false);
    expect(shouldShowInspiration(shown, SIGN_IN, NOON, false)).toBe(false);
    expect(shouldShowInspiration(shown, { kind: 'resume', awayMs: 5 * RESUME_AFTER_MS }, NOON, false)).toBe(false);
  });

  it('moves to the next day at Manila midnight, not the phone\'s', () => {
    const shown = onceADay({ lastShownDay: '2026-12-18' });
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 18, 23, 59), false)).toBe(false);
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 19, 0, 0), false)).toBe(true);
    // 23:30 on the 18th in Manila is already the 18th's evening in New York (the test phone's zone) and the 19th nowhere.
    expect(shouldShowInspiration(shown, COLD, manilaEpoch(2026, 12, 18, 23, 30), false)).toBe(false);
  });

  it('a return after 30 minutes or more shows on a new day only', () => {
    expect(shouldShowInspiration(onceADay({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: RESUME_AFTER_MS }, NOON, false)).toBe(true);
    expect(shouldShowInspiration(onceADay({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: RESUME_AFTER_MS - 1 }, NOON, false)).toBe(false);
  });

  it('a return under 30 minutes never shows, even on a new day', () => {
    expect(shouldShowInspiration(onceADay({ lastShownDay: '2026-12-17' }), { kind: 'resume', awayMs: 60_000 }, NOON, false)).toBe(false);
  });
});

describe('shouldShowInspiration: whatever the choice', () => {
  it('never shows while the tour runs, and never when it is off', () => {
    for (const showMode of ['every_open', 'once_a_day'] as const) {
      expect(shouldShowInspiration(prefs({ showMode }), COLD, NOON, true)).toBe(false);
      expect(shouldShowInspiration(prefs({ showMode, isOn: false }), COLD, NOON, false)).toBe(false);
    }
  });
});

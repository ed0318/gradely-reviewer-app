import { describe, expect, it } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { DEFAULT_INSPIRATION_PREFS, parsePreferences } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import type { InspirationEntry } from '../inspirationTypes';
import { isCurrentQuote, pickInspiration, QUOTE_LIFETIME_MS } from '../pickInspiration';
import { rememberInspiration } from '../rememberInspiration';

const quote = (id: string): InspirationEntry => ({ id, text: `quote ${id}`, author: null });
const prefs = (change: Partial<InspirationPrefs> = {}): InspirationPrefs => ({ ...DEFAULT_INSPIRATION_PREFS, ...change });
const ENTRIES = ['q1', 'q2', 'q3', 'q4', 'q5'].map(quote);
const HOUR = 60 * 60 * 1000;
const MORNING = manilaEpoch(2026, 12, 18, 8, 0);
const first = () => 0;
const last = () => 0.999999;

/** A repeatable stand-in for Math.random (a small linear generator), so a long run is the same every time. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

/** Opens the app once a day (24 hours apart, so every open is past the 12 hours) and returns the ids shown, saving what `rememberInspiration` says. */
function openOnDays(days: number, random: () => number, start: InspirationPrefs = prefs()): { shown: string[]; saved: InspirationPrefs } {
  let current = start;
  const shown: string[] = [];
  for (let day = 1; day <= days; day += 1) {
    const now = manilaEpoch(2026, 12, day, 8, 0);
    const entry = pickInspiration(ENTRIES, current, now, random);
    shown.push(entry.id);
    current = rememberInspiration(current, entry.id, now, ENTRIES);
  }
  return { shown, saved: current };
}

describe('pickInspiration', () => {
  it('picks with the random source it is given', () => {
    expect(pickInspiration(ENTRIES, prefs(), MORNING, first).id).toBe('q1');
    expect(pickInspiration(ENTRIES, prefs(), MORNING, last).id).toBe('q5');
  });

  it('does not repeat a quote within a cycle, whatever the random source gives', () => {
    for (const random of [first, last, seededRandom(1), seededRandom(99)]) {
      const { shown } = openOnDays(ENTRIES.length, random);
      expect([...shown].sort()).toEqual(['q1', 'q2', 'q3', 'q4', 'q5']);
    }
  });

  it('starts a new cycle after every quote has been shown, never opening it with the quote shown last', () => {
    for (const random of [first, last, seededRandom(7), seededRandom(42)]) {
      const { shown, saved } = openOnDays(ENTRIES.length * 3, random);
      for (let cycle = 0; cycle < 3; cycle += 1) expect([...shown.slice(cycle * 5, cycle * 5 + 5)].sort()).toEqual(['q1', 'q2', 'q3', 'q4', 'q5']);
      for (let at = 1; at < shown.length; at += 1) expect(shown[at]).not.toBe(shown[at - 1]);
      // 15 days, 3 whole cycles: the history is exactly the last cycle.
      expect(saved.recentIds).toHaveLength(ENTRIES.length);
    }
  });

  it('gives the same quote for 12 hours from when it was first shown, whatever the random source says', () => {
    const shown = rememberInspiration(prefs({ recentIds: ['q4', 'q2'] }), 'q3', MORNING, ENTRIES);
    expect(shown).toMatchObject({ recentIds: ['q3', 'q4', 'q2'], quoteShownAt: MORNING, lastShownDay: '2026-12-18' });
    for (const random of [first, last, seededRandom(3)]) {
      expect(pickInspiration(ENTRIES, shown, MORNING, random).id).toBe('q3');
      expect(pickInspiration(ENTRIES, shown, MORNING + 12 * HOUR - 60_000, random).id).toBe('q3');
    }
  });

  it('keeps the quote across Manila midnight while the 12 hours have not passed', () => {
    const evening = manilaEpoch(2026, 12, 18, 22, 0);
    const shown = rememberInspiration(prefs(), 'q3', evening, ENTRIES);
    expect(pickInspiration(ENTRIES, shown, manilaEpoch(2026, 12, 19, 9, 59), first).id).toBe('q3');
  });

  it('picks a new quote at 12 hours, not one already in the cycle', () => {
    const shown = rememberInspiration(prefs({ recentIds: ['q4', 'q2'] }), 'q3', MORNING, ENTRIES);
    for (const random of [first, last]) expect(['q1', 'q5']).toContain(pickInspiration(ENTRIES, shown, MORNING + QUOTE_LIFETIME_MS, random).id);
  });

  it('gives the same quote when asked twice inside the 12 hours, even at the end of a cycle', () => {
    const full = prefs({ lastShownDay: '2026-12-18', quoteShownAt: MORNING, recentIds: ['q2', 'q1', 'q3', 'q4', 'q5'] });
    expect(pickInspiration(ENTRIES, full, MORNING + HOUR, first).id).toBe('q2');
    expect(pickInspiration(ENTRIES, full, MORNING + HOUR, last).id).toBe('q2');
  });

  it('treats a missing, odd or future quoteShownAt as no current quote (an old file with only a day, a clock set back)', () => {
    const old = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, lastShownDay: '2026-12-18', recentIds: ['q3'] } })).inspiration;
    expect(old.quoteShownAt).toBeNull();
    expect(pickInspiration(ENTRIES, old, MORNING, first).id).not.toBe('q3');
    for (const quoteShownAt of ['soon', -5, 0, null, {}]) {
      const parsed = parsePreferences(JSON.stringify({ version: 1, inspiration: { recentIds: ['q3'], quoteShownAt } })).inspiration;
      expect(isCurrentQuote(parsed, MORNING)).toBe(false);
    }
    const future = prefs({ recentIds: ['q3'], quoteShownAt: MORNING + HOUR });
    expect(isCurrentQuote(future, MORNING)).toBe(false);
  });

  it('works with a missing history: nothing remembered gives a pick from every quote', () => {
    expect(pickInspiration(ENTRIES, prefs({ recentIds: [], lastShownDay: null }), MORNING, last).id).toBe('q5');
  });

  it('works with a corrupt history file: the pick is a bundled quote and the bookkeeping is clean', () => {
    const corrupt = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, lastShownDay: '2026-12-18', quoteShownAt: MORNING, recentIds: [7, null, '', 'gone', 'gone'] } })).inspiration;
    // The current quote is not bundled any more: pick again, ruling out nothing real.
    const entry = pickInspiration(ENTRIES, corrupt, MORNING, first);
    expect(ENTRIES.map((candidate) => candidate.id)).toContain(entry.id);
    expect(rememberInspiration(corrupt, entry.id, MORNING, ENTRIES).recentIds).toEqual([entry.id, 'gone']);
    for (const garbage of ['{"version":1,', '[]', 'null', '{"version":2}']) {
      const parsed = parsePreferences(garbage).inspiration;
      expect(ENTRIES.map((candidate) => candidate.id)).toContain(pickInspiration(ENTRIES, parsed, MORNING, first).id);
    }
  });

  it('works with a history that names quotes since removed: they no longer count toward the cycle', () => {
    const stale = prefs({ lastShownDay: '2026-12-17', recentIds: ['q1', 'removed-1', 'q2', 'q3', 'q4'] });
    expect(pickInspiration(ENTRIES, stale, MORNING, first).id).toBe('q5');
  });

  it('refuses an empty list', () => {
    expect(() => pickInspiration([], prefs(), MORNING, first)).toThrow(RangeError);
  });

  it('with one quote only, shows it at every new pick', () => {
    const only = [quote('only')];
    let current = prefs();
    const ids: string[] = [];
    for (const day of [18, 19, 20]) {
      const now = manilaEpoch(2026, 12, day, 8, 0);
      const entry = pickInspiration(only, current, now, first);
      ids.push(entry.id);
      current = rememberInspiration(current, entry.id, now, only);
    }
    expect(ids).toEqual(['only', 'only', 'only']);
  });
});

describe('rememberInspiration', () => {
  it('notes the day, the start of the 12 hours and the quote, newest first, without repeats', () => {
    const now = manilaEpoch(2026, 12, 19, 8, 0);
    const next = rememberInspiration(prefs({ recentIds: ['q2', 'q1'] }), 'q1', now, ENTRIES);
    expect(next).toMatchObject({ lastShownDay: '2026-12-19', quoteShownAt: now, recentIds: ['q1', 'q2'] });
  });

  it('starts the history over when the quote opens a new cycle', () => {
    const next = rememberInspiration(prefs({ recentIds: ['q4', 'q1', 'q2', 'q3', 'q5'] }), 'q1', MORNING, ENTRIES);
    expect(next.recentIds).toEqual(['q1']);
  });

  it('keeps the history within its guard when a corrupt file has far more ids than quotes', () => {
    const many = rememberInspiration(prefs({ recentIds: Array.from({ length: 700 }, (_, i) => `id-${i}`) }), 'new', MORNING, ENTRIES);
    expect(many.recentIds).toHaveLength(500);
    expect(many.recentIds[0]).toBe('new');
  });

  it('changes nothing for a repeat of the current quote, the same prefs object coming back', () => {
    const shown = rememberInspiration(prefs({ recentIds: ['q2'] }), 'q3', MORNING, ENTRIES);
    expect(rememberInspiration(shown, 'q3', MORNING + 5 * HOUR, ENTRIES)).toBe(shown);
    // Even when it finished a cycle: the history is not reset by a repeat.
    const full = prefs({ lastShownDay: '2026-12-18', quoteShownAt: MORNING, recentIds: ['q1', 'q2', 'q3', 'q4', 'q5'] });
    expect(rememberInspiration(full, 'q1', MORNING + HOUR, ENTRIES)).toBe(full);
  });

  it('moves only the Manila day for a repeat of the current quote past midnight, keeping its 12 hours', () => {
    const evening = manilaEpoch(2026, 12, 18, 22, 0);
    const shown = rememberInspiration(prefs(), 'q3', evening, ENTRIES);
    const next = rememberInspiration(shown, 'q3', manilaEpoch(2026, 12, 19, 8, 0), ENTRIES);
    expect(next).toEqual({ ...shown, lastShownDay: '2026-12-19' });
    expect(next.quoteShownAt).toBe(evening);
  });

  it('starts new 12 hours when an expired quote is the only one to show again', () => {
    const only = [quote('only')];
    const shown = rememberInspiration(prefs(), 'only', MORNING, only);
    const later = rememberInspiration(shown, 'only', MORNING + 13 * HOUR, only);
    expect(later.quoteShownAt).toBe(MORNING + 13 * HOUR);
    expect(later.recentIds).toEqual(['only']);
  });
});

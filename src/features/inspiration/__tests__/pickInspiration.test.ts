import { describe, expect, it } from 'vitest';
import { DEFAULT_INSPIRATION_PREFS, parsePreferences } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import type { InspirationEntry } from '../inspirationTypes';
import { pickInspiration } from '../pickInspiration';
import { rememberInspiration } from '../rememberInspiration';

const quote = (id: string): InspirationEntry => ({ id, text: `quote ${id}`, author: null });
const prefs = (change: Partial<InspirationPrefs> = {}): InspirationPrefs => ({ ...DEFAULT_INSPIRATION_PREFS, ...change });
const ENTRIES = ['q1', 'q2', 'q3', 'q4', 'q5'].map(quote);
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

/** Opens the app on each of `days` consecutive days and returns the ids shown, saving what `rememberInspiration` says. */
function openOnDays(days: number, random: () => number, start: InspirationPrefs = prefs()): { shown: string[]; saved: InspirationPrefs } {
  let current = start;
  const shown: string[] = [];
  for (let day = 1; day <= days; day += 1) {
    const today = `2026-12-${String(day).padStart(2, '0')}` as const;
    const entry = pickInspiration(ENTRIES, current, today, random);
    shown.push(entry.id);
    current = rememberInspiration(current, entry.id, today, ENTRIES);
  }
  return { shown, saved: current };
}

describe('pickInspiration', () => {
  it('picks with the random source it is given', () => {
    expect(pickInspiration(ENTRIES, prefs(), '2026-12-18', first).id).toBe('q1');
    expect(pickInspiration(ENTRIES, prefs(), '2026-12-18', last).id).toBe('q5');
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

  it('gives the same quote all day, whatever the random source says', () => {
    const shownToday = rememberInspiration(prefs({ recentIds: ['q4', 'q2'] }), 'q3', '2026-12-18', ENTRIES);
    expect(shownToday.recentIds).toEqual(['q3', 'q4', 'q2']);
    for (const random of [first, last, seededRandom(3)]) expect(pickInspiration(ENTRIES, shownToday, '2026-12-18', random).id).toBe('q3');
    // The next Manila day is a new pick: not today's, and not one already in the cycle.
    expect(['q1', 'q5']).toContain(pickInspiration(ENTRIES, shownToday, '2026-12-19', first).id);
  });

  it('gives the same quote when asked twice on one day, even at the end of a cycle', () => {
    const full = prefs({ lastShownDay: '2026-12-18', recentIds: ['q2', 'q1', 'q3', 'q4', 'q5'] });
    expect(pickInspiration(ENTRIES, full, '2026-12-18', first).id).toBe('q2');
    expect(pickInspiration(ENTRIES, full, '2026-12-18', last).id).toBe('q2');
  });

  it('works with a missing history: nothing remembered gives a pick from every quote', () => {
    expect(pickInspiration(ENTRIES, prefs({ recentIds: [], lastShownDay: null }), '2026-12-18', last).id).toBe('q5');
  });

  it('works with a corrupt history file: the pick is a bundled quote and the bookkeeping is clean', () => {
    const corrupt = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, lastShownDay: '2026-12-18', recentIds: [7, null, '', 'gone', 'gone'] } })).inspiration;
    // Today's "shown" quote is not bundled any more: pick again, ruling out nothing real.
    const entry = pickInspiration(ENTRIES, corrupt, '2026-12-18', first);
    expect(ENTRIES.map((candidate) => candidate.id)).toContain(entry.id);
    expect(rememberInspiration(corrupt, entry.id, '2026-12-18', ENTRIES).recentIds).toEqual([entry.id, 'gone']);
    for (const garbage of ['{"version":1,', '[]', 'null', '{"version":2}']) {
      const parsed = parsePreferences(garbage).inspiration;
      expect(ENTRIES.map((candidate) => candidate.id)).toContain(pickInspiration(ENTRIES, parsed, '2026-12-18', first).id);
    }
  });

  it('works with a history that names quotes since removed: they no longer count toward the cycle', () => {
    const stale = prefs({ lastShownDay: '2026-12-17', recentIds: ['q1', 'removed-1', 'q2', 'q3', 'q4'] });
    expect(pickInspiration(ENTRIES, stale, '2026-12-18', first).id).toBe('q5');
  });

  it('refuses an empty list', () => {
    expect(() => pickInspiration([], prefs(), '2026-12-18', first)).toThrow(RangeError);
  });

  it('with one quote only, shows it every day', () => {
    const only = [quote('only')];
    const { shown } = (() => {
      let current = prefs();
      const ids: string[] = [];
      for (const today of ['2026-12-18', '2026-12-19', '2026-12-20'] as const) {
        const entry = pickInspiration(only, current, today, first);
        ids.push(entry.id);
        current = rememberInspiration(current, entry.id, today, only);
      }
      return { shown: ids };
    })();
    expect(shown).toEqual(['only', 'only', 'only']);
  });
});

describe('rememberInspiration', () => {
  it('notes the day and the quote, newest first, without repeats', () => {
    const next = rememberInspiration(prefs({ recentIds: ['q2', 'q1'] }), 'q1', '2026-12-19', ENTRIES);
    expect(next).toMatchObject({ lastShownDay: '2026-12-19', recentIds: ['q1', 'q2'] });
  });

  it('starts the history over when the quote opens a new cycle', () => {
    const next = rememberInspiration(prefs({ recentIds: ['q4', 'q1', 'q2', 'q3', 'q5'] }), 'q1', '2026-12-19', ENTRIES);
    expect(next.recentIds).toEqual(['q1']);
  });

  it('keeps the history within its guard when a corrupt file has far more ids than quotes', () => {
    const many = rememberInspiration(prefs({ recentIds: Array.from({ length: 700 }, (_, i) => `id-${i}`) }), 'new', '2026-12-19', ENTRIES);
    expect(many.recentIds).toHaveLength(500);
    expect(many.recentIds[0]).toBe('new');
  });
});

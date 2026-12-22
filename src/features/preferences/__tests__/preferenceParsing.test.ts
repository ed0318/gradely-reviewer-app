import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MUSIC_PREFS } from '@/features/music/musicPrefsParsing';
import { cleanPreferences, DEFAULT_INSPIRATION_PREFS, DEFAULT_PREFERENCES, MAX_RECENT_INSPIRATIONS, parsePreferences, serializePreferences } from '../preferenceParsing';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('the defaults', () => {
  it('are the spec defaults: the quote on, none shown yet', () => {
    expect(DEFAULT_INSPIRATION_PREFS).toEqual({ isOn: true, showMode: 'every_open', lastShownDay: null, quoteShownAt: null, recentIds: [] });
  });
});

describe('parsePreferences', () => {
  it('gives the defaults, without a warning, when there is no file', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(warn).not.toHaveBeenCalled();
  });

  it('gives the defaults, with a warning, for unreadable text, an unknown version or a wrong shape', () => {
    for (const text of ['{"version":1,', '{"version":2}', '[]', '"x"', 'null']) expect(parsePreferences(text)).toEqual(DEFAULT_PREFERENCES);
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it('keeps the valid fields and defaults the broken ones', () => {
    const text = JSON.stringify({
      version: 1,
      inspiration: { isOn: false, lastShownDay: '2026-02-30', recentIds: ['a', '', 4, 'a', 'b'] },
      exam: { isNextVibrationOn: 'no' },
      pendingLevelReset: { accountId: 'a', level: 'college', otherText: null, idempotencyKey: 'k' },
    });
    expect(parsePreferences(text)).toEqual({
      version: 1,
      templateBoard: 'let',
      templateGrades: { elementary: null, high_school: null },
      exam: { isNextVibrationOn: true, isNextSoundOn: false },
      music: DEFAULT_MUSIC_PREFS,
      inspiration: { isOn: false, showMode: 'every_open', lastShownDay: null, quoteShownAt: null, recentIds: ['a', 'b'] },
    });
  });

  it('reads an old file with the Exam feel group, keeps only the vibration and sound switches and drops the other keys when saved', () => {
    const old = JSON.stringify({
      version: 1,
      inspiration: { isOn: false },
      exam: { isChargeConfirmOn: false, isCheckingMomentOn: false, isConfettiOn: false, passingPercent: 90, isNextVibrationOn: false },
    });
    const parsed = parsePreferences(old);
    expect(parsed).toEqual({ ...DEFAULT_PREFERENCES, inspiration: { ...DEFAULT_INSPIRATION_PREFS, isOn: false }, exam: { isNextVibrationOn: false, isNextSoundOn: false } });
    expect(warn).not.toHaveBeenCalled();
    expect(serializePreferences(parsed)).not.toMatch(/isChargeConfirmOn|isCheckingMomentOn|passingPercent|isConfettiOn/);
  });

  it('reads the template board as one of the four, and anything else as LET', () => {
    expect(DEFAULT_PREFERENCES.templateBoard).toBe('let');
    for (const board of ['let', 'cse', 'nle', 'cpale']) expect(cleanPreferences({ templateBoard: board }).templateBoard).toBe(board);
    for (const value of ['LET', 'bar', '', 4, null, undefined, {}]) expect(cleanPreferences({ templateBoard: value }).templateBoard).toBe('let');
    expect(parsePreferences(serializePreferences({ ...DEFAULT_PREFERENCES, templateBoard: 'cse' })).templateBoard).toBe('cse');
  });

  it('remembers at most 500 shown quotes, a guard against a corrupt file', () => {
    const recentIds = Array.from({ length: 700 }, (_, i) => `id-${i}`);
    expect(cleanPreferences({ inspiration: { recentIds } }).inspiration.recentIds).toEqual(recentIds.slice(0, MAX_RECENT_INSPIRATIONS));
  });

  it('reads an old file that still has the Bible verse, "how often" and last-shown-time keys, and ignores them', () => {
    const old = JSON.stringify({
      version: 1,
      inspiration: { isOn: false, content: 'verses', verseLanguage: 'tl', frequency: 'every_open', lastShownDay: '2026-12-17', lastShownAt: 1_800_000_000_000, recentIds: ['verse:PHI.4.13', 'quote:004'] },
    });
    const parsed = parsePreferences(old);
    expect(parsed.inspiration).toEqual({ isOn: false, showMode: 'every_open', lastShownDay: '2026-12-17', quoteShownAt: null, recentIds: ['verse:PHI.4.13', 'quote:004'] });
    expect(parsed.inspiration).not.toHaveProperty('content');
    expect(parsed.inspiration).not.toHaveProperty('verseLanguage');
    expect(parsed.inspiration).not.toHaveProperty('frequency');
    expect(warn).not.toHaveBeenCalled();
    // Saved again, the old keys are gone from the file.
    expect(serializePreferences(parsed)).not.toMatch(/content|verseLanguage|frequency|lastShownAt/);
  });

  it('reads the show choice, and a missing or invalid one means every open', () => {
    const read = (showMode: unknown) => parsePreferences(JSON.stringify({ version: 1, inspiration: { showMode } })).inspiration.showMode;
    expect(read('once_a_day')).toBe('once_a_day');
    expect(read('every_open')).toBe('every_open');
    for (const odd of [undefined, null, 'daily', 'ONCE_A_DAY', 1, true, [], {}]) expect(read(odd)).toBe('every_open');
    expect(parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: false } })).inspiration.showMode).toBe('every_open');
  });

  it('reads when the current quote was first shown, and a missing or invalid value means none', () => {
    const read = (quoteShownAt: unknown) => parsePreferences(JSON.stringify({ version: 1, inspiration: { quoteShownAt } })).inspiration.quoteShownAt;
    expect(read(1_800_000_000_000)).toBe(1_800_000_000_000);
    for (const odd of [undefined, null, 'now', 0, -1, true, [], {}]) expect(read(odd)).toBeNull();
    const old = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: true, lastShownDay: '2026-12-17', recentIds: ['quote:1'] } })).inspiration;
    expect(old).toEqual({ isOn: true, showMode: 'every_open', lastShownDay: '2026-12-17', quoteShownAt: null, recentIds: ['quote:1'] });
  });

  it('round-trips the once a day choice', () => {
    const saved = { ...DEFAULT_PREFERENCES, inspiration: { ...DEFAULT_INSPIRATION_PREFS, showMode: 'once_a_day' as const } };
    expect(parsePreferences(serializePreferences(saved))).toEqual(saved);
  });

  it('round-trips what it wrote', () => {
    const saved = { ...DEFAULT_PREFERENCES, inspiration: { ...DEFAULT_INSPIRATION_PREFS, lastShownDay: '2026-12-18', recentIds: ['x'] } };
    expect(parsePreferences(serializePreferences(saved))).toEqual(saved);
  });
});

describe('a pending level reset left in a tester\'s file', () => {
  it('is ignored, dropped at the next save, and can never start an erase', () => {
    const text = JSON.stringify({ version: 1, pendingLevelReset: { accountId: 'user-1', level: 'college', otherText: null, idempotencyKey: 'key-1' } });
    const read = parsePreferences(text);
    expect(read).toEqual(DEFAULT_PREFERENCES);
    expect('pendingLevelReset' in read).toBe(false);
    expect(serializePreferences(read)).not.toContain('pendingLevelReset');
  });
});

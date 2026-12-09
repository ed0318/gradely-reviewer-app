import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_DECK_PREFS,
  DEFAULT_STUDY_SETTINGS,
  MAX_LOGGED_DAYS,
  parseFlashcardFile,
  parseStudyLog,
  parseStudySettings,
  serializeFlashcardFile,
  serializeStudyLog,
  serializeStudySettings,
} from '../studyFileParsing';
import { previousDay } from '../studyCalendar';
import type { StudySettings } from '../studyTypes';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

const SETTINGS: StudySettings = {
  examDate: '2027-03-15',
  dailyGoal: 25,
  isStreakShown: false,
  reminder: { isOn: true, hour: 6, minute: 30, notificationId: 'note-1' },
};

describe('the defaults', () => {
  it('are nothing set, streak shown, reminder off at 7:00 PM', () => {
    expect(DEFAULT_STUDY_SETTINGS).toEqual({
      examDate: null,
      dailyGoal: null,
      isStreakShown: true,
      reminder: { isOn: false, hour: 19, minute: 0, notificationId: null },
    });
    expect(DEFAULT_DECK_PREFS).toEqual({ order: 'in_order', subset: 'all' });
  });
});

describe('study settings', () => {
  it('give the defaults, quietly, for a missing file', () => {
    expect(parseStudySettings(null)).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(warn).not.toHaveBeenCalled();
  });

  it('round-trip', () => {
    expect(parseStudySettings(serializeStudySettings(SETTINGS))).toEqual(SETTINGS);
  });

  it('write version 1', () => {
    expect(JSON.parse(serializeStudySettings(SETTINGS))).toMatchObject({ version: 1, examDate: '2027-03-15' });
  });

  it('give the defaults and a warning for corrupt JSON', () => {
    expect(parseStudySettings('{"version":1,"examDa')).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(parseStudySettings('')).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('give the defaults and a warning for an unknown version or a wrong shape', () => {
    expect(parseStudySettings(JSON.stringify({ ...SETTINGS, version: 2 }))).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(parseStudySettings(JSON.stringify(SETTINGS))).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(parseStudySettings('[1,2]')).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(parseStudySettings('"text"')).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(parseStudySettings('null')).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it('replace only the field that is wrong', () => {
    const text = JSON.stringify({
      version: 1,
      examDate: '2027-02-30',
      dailyGoal: 9000,
      isStreakShown: false,
      reminder: { isOn: true, hour: 25, minute: 15, notificationId: 7 },
    });
    expect(parseStudySettings(text)).toEqual({
      examDate: null,
      dailyGoal: null,
      isStreakShown: false,
      reminder: { isOn: true, hour: 19, minute: 15, notificationId: null },
    });
  });

  it('refuse a goal that is a fraction, a string or zero', () => {
    for (const dailyGoal of [2.5, '20', 0, -1, null]) {
      expect(parseStudySettings(JSON.stringify({ version: 1, dailyGoal })).dailyGoal).toBeNull();
    }
  });

  it('are forced into range again before a write', () => {
    const written = JSON.parse(serializeStudySettings({ ...SETTINGS, dailyGoal: 501, examDate: 'soon' }));
    expect(written).toMatchObject({ dailyGoal: null, examDate: null });
  });

  it('read a file with extra, unknown fields', () => {
    expect(parseStudySettings(JSON.stringify({ version: 1, ...SETTINGS, future: true }))).toEqual(SETTINGS);
  });
});

describe('the study log', () => {
  it('is empty for a missing file, with no warning', () => {
    expect(parseStudyLog(null)).toEqual({});
    expect(warn).not.toHaveBeenCalled();
  });

  it('round-trips', () => {
    const days = { '2026-12-08': { examItems: 10, cards: 4 }, '2026-12-07': { examItems: 0, cards: 2 } };
    expect(parseStudyLog(serializeStudyLog(days))).toEqual(days);
  });

  it('is empty, with a warning, when corrupt or of another version', () => {
    expect(parseStudyLog('not json')).toEqual({});
    expect(parseStudyLog(JSON.stringify({ version: 9, days: { '2026-12-08': { examItems: 1, cards: 0 } } }))).toEqual({});
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('drops days with a bad date, a bad count or no study', () => {
    const text = JSON.stringify({
      version: 1,
      days: {
        '2026-12-08': { examItems: 3, cards: -2 },
        'yesterday': { examItems: 5, cards: 5 },
        '2026-02-30': { examItems: 5, cards: 5 },
        '2026-12-06': { examItems: 0, cards: 0 },
        '2026-12-05': 'lots',
        '2026-12-04': { examItems: 1.5, cards: 2 },
      },
    });
    expect(parseStudyLog(text)).toEqual({ '2026-12-08': { examItems: 3, cards: 0 }, '2026-12-04': { examItems: 0, cards: 2 } });
  });

  it('keeps the newest 400 days when written', () => {
    const days: Record<string, { examItems: number; cards: number }> = {};
    let cursor = '2026-12-08';
    for (let index = 0; index < MAX_LOGGED_DAYS + 25; index += 1) {
      days[cursor] = { examItems: 1, cards: 0 };
      cursor = previousDay(cursor);
    }
    const kept = parseStudyLog(serializeStudyLog(days));
    expect(Object.keys(kept)).toHaveLength(MAX_LOGGED_DAYS);
    expect(kept['2026-12-08']).toBeDefined();
    expect(kept[cursor]).toBeUndefined();
    expect(kept[previousDay(previousDay(cursor))]).toBeUndefined();
  });
});

describe('a topic’s flashcard file', () => {
  it('gives no marks and the default deck choices for a missing file', () => {
    expect(parseFlashcardFile(null, 't.json')).toEqual({ knownIds: [], prefs: DEFAULT_DECK_PREFS });
    expect(warn).not.toHaveBeenCalled();
  });

  it('round-trips marks and choices', () => {
    const text = serializeFlashcardFile(['a', 'b'], { order: 'shuffled', subset: 'still_learning' });
    expect(parseFlashcardFile(text, 't.json')).toEqual({ knownIds: ['a', 'b'], prefs: { order: 'shuffled', subset: 'still_learning' } });
  });

  it('writes each mark once', () => {
    expect(JSON.parse(serializeFlashcardFile(['a', 'a', 'b'], DEFAULT_DECK_PREFS)).knownQuestionIds).toEqual(['a', 'b']);
  });

  it('gives the defaults and a warning when corrupt or of another version', () => {
    expect(parseFlashcardFile('{', 't.json')).toEqual({ knownIds: [], prefs: DEFAULT_DECK_PREFS });
    expect(parseFlashcardFile(JSON.stringify({ version: 3, knownQuestionIds: ['a'] }), 't.json').knownIds).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('keeps only string ids and falls back on unknown choices', () => {
    const text = JSON.stringify({ version: 1, knownQuestionIds: ['a', 4, null, '', 'a', 'b'], order: 'backwards', subset: 'none' });
    expect(parseFlashcardFile(text, 't.json')).toEqual({ knownIds: ['a', 'b'], prefs: DEFAULT_DECK_PREFS });
  });

  it('treats marks that are not a list as none', () => {
    expect(parseFlashcardFile(JSON.stringify({ version: 1, knownQuestionIds: 'a' }), 't.json').knownIds).toEqual([]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

vi.mock('../studyChangeSignal', () => ({ announceStudyChanged: vi.fn() }));

const files = await import('../studyFiles');
const { announceStudyChanged } = await import('../studyChangeSignal');

const STUDY = 'file:///documents/study/';
const SETTINGS_URI = `${STUDY}settings.json`;
const LOG_URI = `${STUDY}log.json`;
const TOPIC = '3f2a9c1e-7b4d-4e6a-9d10-5c8e2b7a1f44';
const topicUri = (topicId: string) => `${STUDY}flashcards/${topicId}.json`;

const SETTINGS: StudySettings = {
  examDate: '2027-03-15',
  dailyGoal: 30,
  isStreakShown: true,
  reminder: { isOn: true, hour: 18, minute: 45, notificationId: 'note-1' },
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.mocked(announceStudyChanged).mockClear();
  resetFakeFileSystem();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('study settings on disk', () => {
  it('read as the defaults before anything is saved, and create no file', async () => {
    expect(await files.readStudySettings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(readFakeFile(SETTINGS_URI)).toBeUndefined();
  });

  it('save and read back', async () => {
    await files.saveStudySettings(SETTINGS);
    expect(JSON.parse(readFakeFile(SETTINGS_URI) ?? '')).toMatchObject({ version: 1, examDate: '2027-03-15', dailyGoal: 30 });
    expect(await files.readStudySettings()).toEqual(SETTINGS);
  });

  it('leave no .tmp file behind', async () => {
    await files.saveStudySettings(SETTINGS);
    expect(listFakeFiles(STUDY)).toEqual([SETTINGS_URI]);
  });

  it('read as the defaults, with a warning, when the file is corrupt', async () => {
    writeFakeFile(SETTINGS_URI, '{"version":1,');
    expect(await files.readStudySettings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(warn).toHaveBeenCalled();
  });

  it('can be cleared back to nothing set', async () => {
    await files.saveStudySettings(SETTINGS);
    await files.saveStudySettings({ ...SETTINGS, examDate: null, dailyGoal: null });
    expect(await files.readStudySettings()).toMatchObject({ examDate: null, dailyGoal: null });
  });

  it('keep every change when two are made at once', async () => {
    await Promise.all([
      files.updateStudySettings((current) => ({ ...current, examDate: '2027-01-10' })),
      files.updateStudySettings((current) => ({ ...current, dailyGoal: 12 })),
    ]);
    expect(await files.readStudySettings()).toMatchObject({ examDate: '2027-01-10', dailyGoal: 12 });
  });

  it('are forced into range before they are written', async () => {
    await files.saveStudySettings({ ...SETTINGS, dailyGoal: 9999 });
    expect((await files.readStudySettings()).dailyGoal).toBeNull();
  });

  it('keep the old file when a write fails halfway', async () => {
    await files.saveStudySettings(SETTINGS);
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    await expect(files.saveStudySettings({ ...SETTINGS, dailyGoal: 77 })).rejects.toThrow('disk full');
    move.mockRestore();
    expect(await files.readStudySettings()).toEqual(SETTINGS);
    expect(listFakeFiles(STUDY)).toEqual([SETTINGS_URI]);
  });

  it('still run the next write after one failed', async () => {
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await expect(files.saveStudySettings(SETTINGS)).rejects.toThrow();
    await files.saveStudySettings({ ...SETTINGS, dailyGoal: 5 });
    move.mockRestore();
    expect((await files.readStudySettings()).dailyGoal).toBe(5);
  });
});

describe('the study log on disk', () => {
  it('reads as empty before anything is recorded', async () => {
    expect(await files.readStudyLog()).toEqual({});
  });

  it('adds up exam items and cards on the same day', async () => {
    await files.recordStudyActivity({ day: '2026-12-08', examItems: 10 });
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    await files.recordStudyActivity({ day: '2026-12-09', examItems: 4 });
    expect(await files.readStudyLog()).toEqual({ '2026-12-08': { examItems: 10, cards: 2 }, '2026-12-09': { examItems: 4, cards: 0 } });
  });

  it('keeps every count when many are recorded at once', async () => {
    await Promise.all(Array.from({ length: 20 }, () => files.recordStudyActivity({ day: '2026-12-08', cards: 1 })));
    expect((await files.readStudyLog())['2026-12-08']).toEqual({ examItems: 0, cards: 20 });
  });

  it('ignores an empty or negative activity and writes nothing', async () => {
    await files.recordStudyActivity({ day: '2026-12-08' });
    await files.recordStudyActivity({ day: '2026-12-08', examItems: -5, cards: 0 });
    expect(readFakeFile(LOG_URI)).toBeUndefined();
  });

  it('prunes to the newest 400 days on write', async () => {
    const days: Record<string, { examItems: number; cards: number }> = {};
    for (let index = 0; index < 405; index += 1) {
      const date = new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10);
      days[date] = { examItems: 1, cards: 0 };
    }
    writeFakeFile(LOG_URI, JSON.stringify({ version: 1, days }));
    await files.recordStudyActivity({ day: '2027-01-01', cards: 1 });
    const kept = await files.readStudyLog();
    expect(Object.keys(kept)).toHaveLength(400);
    expect(kept['2027-01-01']).toEqual({ examItems: 0, cards: 1 });
    expect(kept['2025-01-01']).toBeUndefined();
  });

  it('never rejects: a failed write is a warning, and the next one works', async () => {
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await expect(files.recordStudyActivity({ day: '2026-12-08', examItems: 3 })).resolves.toBeUndefined();
    move.mockRestore();
    expect(warn).toHaveBeenCalled();
    await files.recordStudyActivity({ day: '2026-12-08', examItems: 2 });
    expect((await files.readStudyLog())['2026-12-08']).toEqual({ examItems: 2, cards: 0 });
  });

  it('starts over from an empty log when the file is corrupt', async () => {
    writeFakeFile(LOG_URI, 'garbage');
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    expect(await files.readStudyLog()).toEqual({ '2026-12-08': { examItems: 0, cards: 1 } });
  });
});

describe('flashcard marks and choices on disk', () => {
  it('start with no marks and the default choices', async () => {
    const state = await files.readFlashcardState(TOPIC);
    expect([...state.knownIds]).toEqual([]);
    expect(state.prefs).toEqual({ order: 'in_order', subset: 'all' });
  });

  it('keep a mark across a read', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardMark(TOPIC, 'q2', true);
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    expect([...(await files.readFlashcardState(TOPIC)).knownIds].sort()).toEqual(['q1', 'q2']);
  });

  it('drop a mark when the card is marked still learning', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardMark(TOPIC, 'q1', false);
    expect((await files.readFlashcardState(TOPIC)).knownIds.size).toBe(0);
  });

  it('remember the deck choices for that topic only', async () => {
    await files.saveFlashcardPrefs(TOPIC, { order: 'shuffled', subset: 'still_learning' });
    expect((await files.readFlashcardState(TOPIC)).prefs).toEqual({ order: 'shuffled', subset: 'still_learning' });
    expect((await files.readFlashcardState('other-topic')).prefs).toEqual({ order: 'in_order', subset: 'all' });
  });

  it('keep the marks when the choices change, and the choices when a mark changes', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardPrefs(TOPIC, { order: 'shuffled', subset: 'all' });
    await files.saveFlashcardMark(TOPIC, 'q2', true);
    const state = await files.readFlashcardState(TOPIC);
    expect([...state.knownIds].sort()).toEqual(['q1', 'q2']);
    expect(state.prefs.order).toBe('shuffled');
  });

  it('clear every mark and keep the choices', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardPrefs(TOPIC, { order: 'shuffled', subset: 'still_learning' });
    await files.clearFlashcardMarks(TOPIC);
    const state = await files.readFlashcardState(TOPIC);
    expect(state.knownIds.size).toBe(0);
    expect(state.prefs).toEqual({ order: 'shuffled', subset: 'still_learning' });
  });

  it('read as the defaults, with a warning, when the file is corrupt', async () => {
    writeFakeFile(topicUri(TOPIC), 'oops');
    const state = await files.readFlashcardState(TOPIC);
    expect(state.knownIds.size).toBe(0);
    expect(warn).toHaveBeenCalled();
  });

  it('keep every mark when many are saved at once', async () => {
    await Promise.all(Array.from({ length: 15 }, (_, index) => files.saveFlashcardMark(TOPIC, `q${index}`, true)));
    expect((await files.readFlashcardState(TOPIC)).knownIds.size).toBe(15);
  });

  it('refuse a topic id that could point outside the folder', async () => {
    await files.saveFlashcardMark('../settings', 'q1', true);
    await files.saveFlashcardMark('a/b', 'q1', true);
    expect(listFakeFiles(STUDY)).toEqual([]);
    expect((await files.readFlashcardState('../settings')).knownIds.size).toBe(0);
  });

  it('delete only that topic’s file', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardMark('other-topic', 'q9', true);
    files.deleteFlashcardFile(TOPIC);
    expect((await files.readFlashcardState(TOPIC)).knownIds.size).toBe(0);
    expect(readFakeFile(topicUri(TOPIC))).toBeUndefined();
    expect(readFakeFile(topicUri('other-topic'))).toBeDefined();
  });

  it('deleting a topic with no file is harmless, and a write queued before it does not bring the file back', async () => {
    files.deleteFlashcardFile('never-studied');
    const pending = files.saveFlashcardMark(TOPIC, 'q1', true);
    files.deleteFlashcardFile(TOPIC);
    await pending;
    await files.readStudySettings();
    expect(readFakeFile(topicUri(TOPIC))).toBeUndefined();
  });
});

describe('the hand-over erase', () => {
  it('deletes the settings, the log and every topic’s marks', async () => {
    await files.saveStudySettings(SETTINGS);
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    files.deleteAllStudyFiles();
    expect(await files.readStudySettings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(await files.readStudyLog()).toEqual({});
    expect((await files.readFlashcardState(TOPIC)).knownIds.size).toBe(0);
    expect(listFakeFiles(STUDY)).toEqual([]);
  });

  it('is harmless on a phone that never studied', async () => {
    files.deleteAllStudyFiles();
    expect(await files.readStudySettings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(warn).not.toHaveBeenCalled();
  });

  it('lets a new owner save settings afterwards', async () => {
    await files.saveStudySettings(SETTINGS);
    files.deleteAllStudyFiles();
    await files.saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, dailyGoal: 10 });
    expect((await files.readStudySettings()).dailyGoal).toBe(10);
  });
});

describe('the level reset erase', () => {
  it('deletes the log and every topic’s marks and keeps the study settings', async () => {
    await files.saveStudySettings(SETTINGS);
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    await files.saveFlashcardMark('other-topic', 'q2', true);
    await files.deleteStudyProgressFiles();
    expect(listFakeFiles(STUDY)).toEqual([SETTINGS_URI]);
    expect(await files.readStudySettings()).toEqual(SETTINGS);
    expect(await files.readStudyLog()).toEqual({});
    expect((await files.readFlashcardState(TOPIC)).knownIds.size).toBe(0);
  });

  it('tells the screens once it is done', async () => {
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    vi.mocked(announceStudyChanged).mockClear();
    await files.deleteStudyProgressFiles();
    expect(announceStudyChanged).toHaveBeenCalledTimes(1);
  });

  it('is harmless on a phone that never studied', async () => {
    await expect(files.deleteStudyProgressFiles()).resolves.toBeUndefined();
    expect(listFakeFiles(STUDY)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('rejects when a file cannot be removed, so the reset is tried again, and the next call still works', async () => {
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    const { File } = await import('expo-file-system');
    const remove = vi.spyOn(File.prototype, 'delete').mockImplementationOnce(() => {
      throw new Error('locked');
    });
    await expect(files.deleteStudyProgressFiles()).rejects.toThrow('locked');
    remove.mockRestore();
    await files.deleteStudyProgressFiles();
    expect(await files.readStudyLog()).toEqual({});
  });
});

describe('telling the screens something changed', () => {
  it('announces each saved change, and a recorded activity', async () => {
    await files.saveStudySettings(SETTINGS);
    await files.recordStudyActivity({ day: '2026-12-08', cards: 1 });
    await files.saveFlashcardMark(TOPIC, 'q1', true);
    expect(announceStudyChanged).toHaveBeenCalledTimes(3);
  });

  it('announces nothing for a read, an empty activity or a failed write', async () => {
    await files.readStudySettings();
    await files.readStudyLog();
    await files.recordStudyActivity({ day: '2026-12-08' });
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    await expect(files.saveStudySettings(SETTINGS)).rejects.toThrow();
    move.mockRestore();
    expect(announceStudyChanged).not.toHaveBeenCalled();
  });
});

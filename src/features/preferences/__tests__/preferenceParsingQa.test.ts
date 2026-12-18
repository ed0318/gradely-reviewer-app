import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';
import { DEFAULT_INSPIRATION_PREFS, DEFAULT_PREFERENCES, parsePreferences } from '../preferenceParsing';

/**
 * QA (T-A8): the preferences file when it is not what the app wrote: empty, cut short, from an older design,
 * or with one bad group. Each falls back field by field and never throws. And the hand-over erase removes the
 * whole folder, including a `.tmp` a crash left behind.
 */

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
const files = await import('../preferenceFiles');

const FOLDER = 'file:///documents/preferences/';
const FILE_URI = `${FOLDER}settings.json`;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetFakeFileSystem();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('parsePreferences on files it did not write', () => {
  it.each([
    ['an empty file', ''],
    ['whitespace only', '   \n '],
    ['a file cut off mid-write', '{"version":1,"inspiration":{"isOn":fal'],
    ['a version written as text', '{"version":"1","inspiration":{"isOn":false}}'],
    ['a newer version', '{"version":2,"inspiration":{"isOn":false}}'],
  ])('gives the defaults, with a warning, for %s', (_name, text) => {
    expect(parsePreferences(text)).toEqual(DEFAULT_PREFERENCES);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('keeps a valid group when the other group is broken', () => {
    const mark = { accountId: 'user-1', level: 'college', otherText: null, idempotencyKey: 'key-1' };
    const read = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: false }, pendingLevelReset: 'broken' }));
    expect(read.inspiration.isOn).toBe(false);
    expect(read.pendingLevelReset).toBeNull();
    const other = parsePreferences(JSON.stringify({ version: 1, inspiration: [1, 2], pendingLevelReset: mark }));
    expect(other.inspiration).toEqual(DEFAULT_INSPIRATION_PREFS);
    expect(other.pendingLevelReset).toEqual(mark);
  });

  it('keeps "off" choices from a file written by the earlier verse design, and drops its old keys', () => {
    const old = { version: 1, inspiration: { isOn: false, content: 'verses', frequency: 'every_open', verseLanguage: 'tl', lastShownDay: '2026-12-17', lastShownAt: 1, recentIds: ['verse:PHI.4.13'] } };
    const read = parsePreferences(JSON.stringify(old));
    expect(read.inspiration).toEqual({ isOn: false, showMode: 'every_open', lastShownDay: '2026-12-17', quoteShownAt: null, recentIds: ['verse:PHI.4.13'] });
  });

  it('treats a switch saved as the text "false" as unknown (default on), never as off by accident', () => {
    const read = parsePreferences(JSON.stringify({ version: 1, inspiration: { isOn: 'false' } }));
    expect(read.inspiration.isOn).toBe(true);
  });

  it('drops an impossible last-shown day, so the card can show again rather than never', () => {
    for (const lastShownDay of ['2026-13-01', '2026-02-29', '18/12/2026', 20261218]) {
      expect(parsePreferences(JSON.stringify({ version: 1, inspiration: { lastShownDay } })).inspiration.lastShownDay).toBeNull();
    }
    expect(parsePreferences(JSON.stringify({ version: 1, inspiration: { lastShownDay: '2028-02-29' } })).inspiration.lastShownDay).toBe('2028-02-29');
  });
});

describe('the preferences file on disk', () => {
  it('reads a corrupt file as the defaults, and the next save writes a clean one over it', async () => {
    writeFakeFile(FILE_URI, '{"version":1,"inspiration":');
    expect(await files.readPreferences()).toEqual(DEFAULT_PREFERENCES);
    await files.updatePreferences((current) => ({ ...current, inspiration: { ...current.inspiration, isOn: false } }));
    expect(JSON.parse(readFakeFile(FILE_URI) ?? 'null')).toMatchObject({ version: 1, inspiration: { isOn: false } });
  });

  it('the hand-over erase removes the whole folder, including a .tmp left by a crash', async () => {
    await files.updatePreferences((current) => ({ ...current, inspiration: { ...current.inspiration, isOn: false } }));
    writeFakeFile(`${FILE_URI}.tmp`, '{"version":1');
    files.deleteAllPreferenceFiles();
    await files.readPreferences();
    expect(listFakeFiles(FOLDER)).toEqual([]);
    expect(await files.readPreferences()).toEqual(DEFAULT_PREFERENCES);
  });
});

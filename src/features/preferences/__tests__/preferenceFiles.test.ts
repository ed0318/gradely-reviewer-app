import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';
import { DEFAULT_PREFERENCES } from '../preferenceParsing';

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const files = await import('../preferenceFiles');
const actions = await import('../preferenceActions');

const FOLDER = 'file:///documents/preferences/';
const FILE_URI = `${FOLDER}settings.json`;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetFakeFileSystem();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('preferences on disk', () => {
  it('read as the defaults before anything is saved, and create no file', async () => {
    expect(await files.readPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(readFakeFile(FILE_URI)).toBeUndefined();
  });

  it('save and read back, leaving no .tmp file', async () => {
    await files.updatePreferences((current) => ({ ...current, inspiration: { ...current.inspiration, isOn: false } }));
    expect((await files.readPreferences()).inspiration.isOn).toBe(false);
    expect(listFakeFiles(FOLDER)).toEqual([FILE_URI]);
  });

  it('load a corrupt file as the defaults, with a warning, and a partly broken one keeping what is valid', async () => {
    writeFakeFile(FILE_URI, '{"version":1,');
    expect(await files.readPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(warn).toHaveBeenCalled();
    writeFakeFile(FILE_URI, JSON.stringify({ version: 1, inspiration: { isOn: false, lastShownDay: 'nope', content: 'nope' } }));
    const read = await files.readPreferences();
    expect(read.inspiration).toEqual({ isOn: false, showMode: 'every_open', lastShownDay: null, quoteShownAt: null, recentIds: [] });
  });

  it('keep every change when two are made at once', async () => {
    await Promise.all([
      actions.saveInspirationChoice({ isOn: false }),
      actions.saveTemplateBoard('cse'),
    ]);
    const read = await files.readPreferences();
    expect(read.inspiration.isOn).toBe(false);
    expect(read.templateBoard).toBe('cse');
  });

  it('keep the old file when a write fails halfway', async () => {
    await actions.saveInspirationChoice({ isOn: false });
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    await actions.saveInspirationChoice({ isOn: true });
    move.mockRestore();
    expect((await files.readPreferences()).inspiration.isOn).toBe(false);
    expect(listFakeFiles(FOLDER)).toEqual([FILE_URI]);
  });

  it('drop the old exam keys at the next save, keeping the vibration switch', async () => {
    writeFakeFile(FILE_URI, JSON.stringify({ version: 1, exam: { isConfettiOn: false, passingPercent: 90, isNextVibrationOn: false } }));
    await actions.saveInspirationChoice({ isOn: false });
    expect(JSON.parse(readFakeFile(FILE_URI) ?? 'null').exam).toEqual({ isNextVibrationOn: false, isNextSoundOn: false });
  });

  it('save the vibration switch', async () => {
    await actions.saveNextVibrationChoice(false);
    expect((await files.readPreferences()).exam).toEqual({ isNextVibrationOn: false, isNextSoundOn: false });
  });

  it('save the template board, which is still there at the next read (an app restart)', async () => {
    expect((await files.readPreferences()).templateBoard).toBe('let');
    await actions.saveTemplateBoard('cpale');
    expect((await files.readPreferences()).templateBoard).toBe('cpale');
    expect(JSON.parse(readFakeFile(FILE_URI) ?? 'null').templateBoard).toBe('cpale');
  });

  it('save the template grade of one level, leave the other level alone, and keep both across a read (an app restart)', async () => {
    expect((await files.readPreferences()).templateGrades).toEqual({ elementary: null, high_school: null });
    await actions.saveTemplateGrade('high_school', 11);
    await actions.saveTemplateGrade('elementary', 5);
    expect((await files.readPreferences()).templateGrades).toEqual({ elementary: 5, high_school: 11 });
    await actions.saveTemplateGrade('elementary', null);
    expect(JSON.parse(readFakeFile(FILE_URI) ?? 'null').templateGrades).toEqual({ elementary: null, high_school: 11 });
  });

  it('end on the last of two quick grade picks (the saves run in order)', async () => {
    await Promise.all([actions.saveTemplateGrade('high_school', 8), actions.saveTemplateGrade('high_school', 10)]);
    expect((await files.readPreferences()).templateGrades.high_school).toBe(10);
  });

  it('throw when the template board cannot be written, so the caller knows', async () => {
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    await expect(actions.saveTemplateBoard('nle')).rejects.toThrow('disk full');
    move.mockRestore();
    expect((await files.readPreferences()).templateBoard).toBe('let');
  });

  it('are deleted by the hand-over erase, after anything already queued', async () => {
    void actions.saveInspirationChoice({ isOn: false });
    files.deleteAllPreferenceFiles();
    await files.readPreferences();
    expect(readFakeFile(FILE_URI)).toBeUndefined();
    expect(await files.readPreferences()).toEqual(DEFAULT_PREFERENCES);
  });
});

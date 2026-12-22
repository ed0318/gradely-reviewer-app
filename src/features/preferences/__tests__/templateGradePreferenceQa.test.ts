import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';
import { DEFAULT_PREFERENCES, parsePreferences, serializePreferences } from '../preferenceParsing';

/**
 * QA (T5, per-grade templates): the saved grade when the file is old, damaged, edited or cannot be written (AC6, AC10, AC12).
 * A bad grade reads as All for its own level only, and never costs the person another setting.
 */
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const files = await import('../preferenceFiles');
const actions = await import('../preferenceActions');

const FOLDER = 'file:///documents/preferences/';
const FILE_URI = `${FOLDER}settings.json`;
const onDisk = () => JSON.parse(readFakeFile(FILE_URI) ?? 'null') as Record<string, unknown>;
const gradesFrom = (templateGrades: unknown) => parsePreferences(JSON.stringify({ version: 1, templateGrades })).templateGrades;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetFakeFileSystem();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('reading the saved grade', () => {
  it('reads a file from before grades as All for both levels, with no warning and every other setting kept', () => {
    const { templateGrades: _none, ...before } = { ...DEFAULT_PREFERENCES, templateBoard: 'nle' as const, exam: { isNextVibrationOn: false, isNextSoundOn: true } };
    expect(parsePreferences(JSON.stringify(before))).toEqual({ ...before, templateGrades: { elementary: null, high_school: null } });
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the first and last grade of each level, and refuses the grade just outside', () => {
    for (const grade of [1, 6]) expect(gradesFrom({ elementary: grade, high_school: null }), String(grade)).toEqual({ elementary: grade, high_school: null });
    for (const grade of [7, 12]) expect(gradesFrom({ elementary: null, high_school: grade }), String(grade)).toEqual({ elementary: null, high_school: grade });
    expect(gradesFrom({ elementary: 7, high_school: 6 })).toEqual({ elementary: null, high_school: null });
    expect(gradesFrom({ elementary: 0, high_school: 13 })).toEqual({ elementary: null, high_school: null });
  });

  it.each([['the text "8"', '8'], ['a negative', -8], ['a fraction', 8.5], ['too large', 1e21], ['true', true], ['a list', [8]], ['an object', { from: 8, to: 8 }], ['the text "all"', 'all']])(
    'reads %s as All, and leaves the other level and the other settings alone',
    (_name, bad) => {
      const read = parsePreferences(JSON.stringify({ version: 1, templateBoard: 'cse', inspiration: { isOn: false }, templateGrades: { elementary: 5, high_school: bad } }));
      expect(read.templateGrades).toEqual({ elementary: 5, high_school: null });
      expect(read.templateBoard).toBe('cse');
      expect(read.inspiration.isOn).toBe(false);
    },
  );

  it.each([['null', null], ['a number', 5], ['a string', 'elementary'], ['a list', [5, 8]], ['an empty object', {}]])('reads %s in place of the whole group as All for both', (_name, bad) => {
    expect(gradesFrom(bad)).toEqual({ elementary: null, high_school: null });
  });

  it('drops a level it does not know, and round-trips what it wrote', () => {
    const read = parsePreferences(JSON.stringify({ version: 1, templateGrades: { elementary: 4, high_school: 11, college: 1 } }));
    expect(read.templateGrades).toEqual({ elementary: 4, high_school: 11 });
    expect(parsePreferences(serializePreferences(read))).toEqual(read);
  });
});

describe('saving the grade', () => {
  it('changes only the grade: the board, the quote and the exam switches stay', async () => {
    await actions.saveTemplateBoard('cpale');
    await actions.saveInspirationChoice({ isOn: false });
    await actions.saveNextVibrationChoice(false);
    const before = onDisk();
    await actions.saveTemplateGrade('high_school', 9);
    expect(onDisk()).toEqual({ ...before, templateGrades: { elementary: null, high_school: 9 } });
    expect(listFakeFiles(FOLDER)).toEqual([FILE_URI]);
  });

  it('cleans a damaged grade of the other level instead of failing', async () => {
    writeFakeFile(FILE_URI, JSON.stringify({ version: 1, templateBoard: 'nle', templateGrades: { elementary: 11, high_school: 'x' } }));
    await actions.saveTemplateGrade('high_school', 7);
    expect(onDisk()).toMatchObject({ templateBoard: 'nle', templateGrades: { elementary: null, high_school: 7 } });
  });

  it('writes a clean file over one cut off mid-write', async () => {
    writeFakeFile(FILE_URI, '{"version":1,"templateGrades":{"elem');
    await actions.saveTemplateGrade('elementary', 6);
    expect((await files.readPreferences()).templateGrades).toEqual({ elementary: 6, high_school: null });
  });

  it('ends on the last pick of a fast run that goes back to All, mixed with other saves', async () => {
    await Promise.all([
      actions.saveTemplateGrade('high_school', 8),
      actions.saveTemplateBoard('cse'),
      actions.saveTemplateGrade('high_school', 10),
      actions.saveTemplateGrade('elementary', 4),
      actions.saveTemplateGrade('high_school', null),
    ]);
    expect(onDisk()).toMatchObject({ templateBoard: 'cse', templateGrades: { elementary: 4, high_school: null } });
  });

  it('throws when it cannot be written, keeps the grade that was saved, and a later save works', async () => {
    await actions.saveTemplateGrade('high_school', 8);
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    await expect(actions.saveTemplateGrade('high_school', 9)).rejects.toThrow('disk full');
    move.mockRestore();
    expect((await files.readPreferences()).templateGrades.high_school).toBe(8);
    await actions.saveTemplateGrade('high_school', 10);
    expect((await files.readPreferences()).templateGrades.high_school).toBe(10);
  });

  it('is gone after the hand-over erase, so the next person on the phone starts at All', async () => {
    void actions.saveTemplateGrade('high_school', 9);
    files.deleteAllPreferenceFiles();
    expect((await files.readPreferences()).templateGrades).toEqual({ elementary: null, high_school: null });
    expect(listFakeFiles(FOLDER)).toEqual([]);
  });
});

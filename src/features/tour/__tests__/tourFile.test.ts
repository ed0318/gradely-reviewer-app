import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const { deleteSavedTour, parseSavedTour, readSavedTour, writeSavedTour } = await import('../tourFile');

const TOUR_URI = 'file:///documents/tour.json';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetFakeFileSystem();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('the tour file', () => {
  it('reads as never decided before anything is saved, and creates no file', async () => {
    expect(await readSavedTour()).toBeNull();
    expect(readFakeFile(TOUR_URI)).toBeUndefined();
  });

  it('saves and reads back { auto, step }', async () => {
    await writeSavedTour({ auto: true, step: 3 });
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual({ auto: true, step: 3 });
    expect(await readSavedTour()).toEqual({ auto: true, step: 3 });
    await writeSavedTour({ auto: false, step: 0 });
    expect(await readSavedTour()).toEqual({ auto: false, step: 0 });
  });

  it.each(['', 'not json', '[]', 'null', '{"auto":"yes","step":1}', '{"auto":true}', '{"auto":true,"step":"2"}', '{"auto":true,"step":null}'])(
    'reads a malformed file (%s) as never decided',
    async (text) => {
      writeFakeFile(TOUR_URI, text);
      expect(await readSavedTour()).toBeNull();
      expect(parseSavedTour(text)).toBeNull();
    },
  );

  it('ignores fields it does not know', () => {
    expect(parseSavedTour('{"auto":true,"step":2,"extra":1}')).toEqual({ auto: true, step: 2 });
  });

  it('reads the length it was saved under, and a file from the 8-step build has none (D11)', () => {
    expect(parseSavedTour('{"auto":true,"step":2,"length":12}')).toEqual({ auto: true, step: 2, length: 12 });
    expect(parseSavedTour('{"auto":true,"step":6}')).toEqual({ auto: true, step: 6 });
    expect(parseSavedTour('{"auto":true,"step":6,"length":"8"}')).toEqual({ auto: true, step: 6 });
  });

  it('is deleted to forget it, and deleting a missing file is fine', async () => {
    await writeSavedTour({ auto: true, step: 1 });
    await deleteSavedTour();
    expect(readFakeFile(TOUR_URI)).toBeUndefined();
    await deleteSavedTour();
    expect(await readSavedTour()).toBeNull();
  });
});

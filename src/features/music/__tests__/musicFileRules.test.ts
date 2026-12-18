import { describe, expect, it } from 'vitest';
import { checkMusicFileCaps, pickMusicExtension, titleFromMusicFileName } from '../musicFileRules';
import { MAX_MUSIC_FILE_BYTES, MAX_MUSIC_FILES, MAX_MUSIC_TRACKS } from '../musicLimits';

const room = { fileCount: 0, trackCount: 0 };

describe('checkMusicFileCaps', () => {
  it('takes a file up to 25 MB, exactly 25 MB included', () => {
    expect(checkMusicFileCaps({ sizeBytes: 1 }, room)).toEqual({ ok: true });
    expect(checkMusicFileCaps({ sizeBytes: MAX_MUSIC_FILE_BYTES }, room)).toEqual({ ok: true });
  });

  it('refuses a file over 25 MB', () => {
    expect(checkMusicFileCaps({ sizeBytes: MAX_MUSIC_FILE_BYTES + 1 }, room)).toEqual({ ok: false, reason: 'too_big' });
  });

  it('takes the 30th song and refuses the 31st', () => {
    expect(checkMusicFileCaps({ sizeBytes: 1 }, { fileCount: MAX_MUSIC_FILES - 1, trackCount: 29 })).toEqual({ ok: true });
    expect(checkMusicFileCaps({ sizeBytes: 1 }, { fileCount: MAX_MUSIC_FILES, trackCount: 30 })).toEqual({ ok: false, reason: 'too_many' });
  });

  it('refuses a song when the list of songs and links together is full', () => {
    expect(checkMusicFileCaps({ sizeBytes: 1 }, { fileCount: 10, trackCount: MAX_MUSIC_TRACKS })).toEqual({ ok: false, reason: 'list_full' });
  });
});

describe('file names', () => {
  it('keeps a plain extension in lower case and falls back to m4a', () => {
    expect(pickMusicExtension('Song.MP3')).toBe('mp3');
    expect(pickMusicExtension('a.b.flac')).toBe('flac');
    expect(pickMusicExtension('noextension')).toBe('m4a');
    expect(pickMusicExtension('weird.ex t')).toBe('m4a');
    expect(pickMusicExtension('toolong.abcdefg')).toBe('m4a');
    expect(pickMusicExtension('.hidden')).toBe('m4a');
  });

  it('makes the title from the name without its extension, cut to 120', () => {
    expect(titleFromMusicFileName('Study Mix.mp3')).toBe('Study Mix');
    expect(titleFromMusicFileName('a.b.mp3')).toBe('a.b');
    expect(titleFromMusicFileName('.mp3')).toBe('.mp3');
    expect(titleFromMusicFileName('   .m4a')).toBe('Untitled');
    expect(titleFromMusicFileName(`${'x'.repeat(200)}.mp3`)).toHaveLength(120);
  });
});

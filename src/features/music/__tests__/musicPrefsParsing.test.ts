import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanPreferences, DEFAULT_PREFERENCES, parsePreferences, serializePreferences } from '@/features/preferences/preferenceParsing';
import { BUILTIN_TRACK_IDS, DEFAULT_BUILTIN_TRACK_ID } from '../builtinTrackIds';
import { DEFAULT_MUSIC_PREFS, cleanMusicPrefs } from '../musicPrefsParsing';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

const FILE = { id: 'a1', kind: 'file', title: 'Study mix', source: 'music/a1.mp3', isOn: true, addedAt: 5 };
const LINK = { id: 'b2', kind: 'link', title: 'Lofi', source: 'https://example.com/lofi.mp3', isOn: false, addedAt: 6 };

describe('music preferences on a fresh install', () => {
  it('are on, with no tracks of the person\'s own, shuffle off and repeat all', () => {
    expect(DEFAULT_PREFERENCES.music).toEqual({
      isOn: true,
      tracks: [],
      disabledBuiltinIds: ['builtin-bach-goldberg-var-01-02', 'builtin-bach-goldberg-var-07-08', 'builtin-bach-goldberg-var-18-19'],
      isShuffleOn: false,
      repeat: 'all',
      hasChosenMusic: false,
    });
    expect(parsePreferences(null).music).toEqual(DEFAULT_MUSIC_PREFS);
  });

  it('start with only Variations 4 and 5 of the built-in tracks on, every other one off', () => {
    expect(DEFAULT_BUILTIN_TRACK_ID).toBe('builtin-bach-goldberg-var-04-05');
    expect(DEFAULT_MUSIC_PREFS.disabledBuiltinIds).toEqual(BUILTIN_TRACK_IDS.filter((id) => id !== DEFAULT_BUILTIN_TRACK_ID));
    expect(DEFAULT_MUSIC_PREFS.disabledBuiltinIds).not.toContain(DEFAULT_BUILTIN_TRACK_ID);
    expect(DEFAULT_MUSIC_PREFS.disabledBuiltinIds).toHaveLength(BUILTIN_TRACK_IDS.length - 1);
  });

  it('leave the sound on Next off and the vibration on', () => {
    expect(DEFAULT_PREFERENCES.exam).toEqual({ isNextVibrationOn: true, isNextSoundOn: false });
  });

  it('are the defaults for a file written before music existed', () => {
    const read = parsePreferences(JSON.stringify({ version: 1, exam: { isNextVibrationOn: false } }));
    expect(read.music).toEqual(DEFAULT_MUSIC_PREFS);
    expect(read.exam).toEqual({ isNextVibrationOn: false, isNextSoundOn: false });
  });
});

describe('a track\'s length', () => {
  it('is kept when it is a positive number', () => {
    expect(cleanMusicPrefs({ tracks: [{ ...FILE, durationMs: 192_000 }, { ...LINK, durationMs: 372_500 }] }).tracks.map((track) => track.durationMs)).toEqual([192_000, 372_500]);
  });

  it('is left out when it is missing, or is not a finite positive number, and the track stays', () => {
    const bad = [undefined, 0, -1, 'long', null, Number.NaN, Number.POSITIVE_INFINITY, {}];
    const read = cleanMusicPrefs({ tracks: bad.map((durationMs, index) => ({ ...FILE, id: `t${index}`, source: `music/t${index}.mp3`, durationMs })) });
    expect(read.tracks).toHaveLength(bad.length);
    for (const track of read.tracks) expect(track).not.toHaveProperty('durationMs');
  });

  it('round trips through a write', () => {
    const preferences = cleanPreferences({ version: 1, music: { tracks: [{ ...FILE, durationMs: 1234 }] } });
    expect(parsePreferences(serializePreferences(preferences)).music.tracks[0].durationMs).toBe(1234);
  });
});

describe('whether the person has chosen their music', () => {
  it('is false on a fresh install and for a file written before music existed', () => {
    expect(parsePreferences(null).music.hasChosenMusic).toBe(false);
    expect(parsePreferences(JSON.stringify({ version: 1 })).music.hasChosenMusic).toBe(false);
  });

  it('counts a stored music group from before the flag as chosen, and keeps a stored value', () => {
    expect(cleanMusicPrefs({ isOn: true, tracks: [FILE] }).hasChosenMusic).toBe(true);
    expect(cleanMusicPrefs({ isOn: true, hasChosenMusic: false }).hasChosenMusic).toBe(false);
    expect(cleanMusicPrefs({ isOn: true, hasChosenMusic: true }).hasChosenMusic).toBe(true);
    expect(cleanMusicPrefs({ isOn: true, hasChosenMusic: 'yes' }).hasChosenMusic).toBe(true);
  });
});

describe('reading the music group', () => {
  it('keeps valid values', () => {
    const music = { isOn: true, tracks: [FILE, LINK], disabledBuiltinIds: ['x'], isShuffleOn: true, repeat: 'one', hasChosenMusic: false };
    expect(cleanMusicPrefs(music)).toEqual(music);
  });

  it('falls back field by field', () => {
    const read = cleanMusicPrefs({ isOn: 'yes', tracks: 'nope', disabledBuiltinIds: 5, isShuffleOn: 1, repeat: 'sometimes' });
    expect(read).toEqual({ ...DEFAULT_MUSIC_PREFS, hasChosenMusic: true });
    expect(cleanMusicPrefs({ isOn: true, repeat: 'sometimes' })).toEqual({ ...DEFAULT_MUSIC_PREFS, isOn: true, hasChosenMusic: true });
  });

  it('uses the default list of off built-ins when the stored group has none, and keeps a stored list, even an empty one', () => {
    expect(cleanMusicPrefs({ isOn: false }).disabledBuiltinIds).toEqual(DEFAULT_MUSIC_PREFS.disabledBuiltinIds);
    expect(cleanMusicPrefs({ isOn: false })).toMatchObject({ isOn: false });
    expect(cleanMusicPrefs({ disabledBuiltinIds: [] }).disabledBuiltinIds).toEqual([]);
    expect(cleanMusicPrefs({ disabledBuiltinIds: ['builtin-bach-goldberg-var-04-05'] }).disabledBuiltinIds).toEqual(['builtin-bach-goldberg-var-04-05']);
  });

  it('drops a broken track and keeps the others', () => {
    const read = cleanMusicPrefs({
      tracks: [
        FILE,
        null,
        'text',
        { ...LINK, id: '' },
        { ...LINK, id: 'c3', kind: 'stream' },
        { ...LINK, id: 'd4', source: 'http://example.com/a.mp3' },
        { ...LINK, id: 'e5', source: 'https://www.youtube.com/watch?v=1' },
        { ...FILE, id: 'f6', source: '../../etc/passwd' },
        { ...FILE, id: 'g7', source: 'music/../secret.mp3' },
        { ...FILE, id: 'h8', source: 'photos/h8.mp3' },
        LINK,
      ],
    });
    expect(read.tracks.map((track) => track.id)).toEqual(['a1', 'b2']);
  });

  it('mends a track field: an odd switch is on, a missing title is Untitled, a long title is cut', () => {
    const [track] = cleanMusicPrefs({ tracks: [{ ...FILE, isOn: 'x', title: '   ', addedAt: 'later' }] }).tracks;
    expect(track).toMatchObject({ isOn: true, title: 'Untitled', addedAt: 0 });
    const [long] = cleanMusicPrefs({ tracks: [{ ...FILE, title: 'y'.repeat(300) }] }).tracks;
    expect(long.title).toHaveLength(120);
  });

  it('drops a repeated id', () => {
    expect(cleanMusicPrefs({ tracks: [FILE, { ...FILE, title: 'again' }] }).tracks).toHaveLength(1);
  });

  it('keeps only the first 30 songs, and 100 entries in all', () => {
    const files = Array.from({ length: 40 }, (_, index) => ({ ...FILE, id: `f${index}`, source: `music/f${index}.mp3` }));
    expect(cleanMusicPrefs({ tracks: files }).tracks).toHaveLength(30);
    const links = Array.from({ length: 120 }, (_, index) => ({ ...LINK, id: `l${index}`, source: `https://example.com/${index}.mp3` }));
    expect(cleanMusicPrefs({ tracks: links }).tracks).toHaveLength(100);
    const read = cleanMusicPrefs({ tracks: [...files.slice(0, 30), ...links] }).tracks;
    expect(read).toHaveLength(100);
    expect(read.filter((track) => track.kind === 'file')).toHaveLength(30);
  });

  it('removes repeated or empty built-in ids', () => {
    expect(cleanMusicPrefs({ disabledBuiltinIds: ['a', 'a', '', 3, 'b'] }).disabledBuiltinIds).toEqual(['a', 'b']);
  });
});

describe('the whole file', () => {
  it('loads a partly broken music group beside valid parts, and warns for none of it', () => {
    const text = JSON.stringify({ version: 1, inspiration: { isOn: false }, exam: { isNextSoundOn: true }, music: { isOn: true, tracks: [FILE, 'junk'], repeat: 'zzz' } });
    const read = parsePreferences(text);
    expect(read.inspiration.isOn).toBe(false);
    expect(read.exam.isNextSoundOn).toBe(true);
    expect(read.music).toMatchObject({ isOn: true, repeat: 'all' });
    expect(read.music.tracks).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('round trips through a write', () => {
    const preferences = cleanPreferences({ version: 1, music: { isOn: true, tracks: [FILE, LINK], disabledBuiltinIds: ['b'], isShuffleOn: true, repeat: 'off' } });
    expect(parsePreferences(serializePreferences(preferences))).toEqual(preferences);
  });

  it('is the defaults for a corrupt file', () => {
    expect(parsePreferences('{"version":1,"music":')).toEqual(DEFAULT_PREFERENCES);
  });
});

import Module from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { cleanMusicPrefs } from '../musicPrefsParsing';
import type { BuiltinTrack } from '../builtinTracks';
import { BUILTIN_TRACK_IDS, DEFAULT_BUILTIN_TRACK_ID } from '../builtinTrackIds';
import { listPlayableTracks } from '../listPlayableTracks';

const MUSIC_DIR = join(process.cwd(), 'assets', 'music');
const CATALOG_SOURCE = join(process.cwd(), 'src', 'features', 'music', 'builtinTracks.ts');
const MAX_TOTAL_BYTES = 7 * 1024 * 1024;

/** Metro gives a bundled file a number. Node cannot read an `.m4a`, so give each one a number here too. */
let nextAssetNumber = 1;
let tracks: readonly BuiltinTrack[] = [];

beforeAll(async () => {
  (Module as unknown as { _extensions: Record<string, (module: { exports: unknown }) => void> })._extensions['.m4a'] = (module) => {
    module.exports = nextAssetNumber++;
  };
  tracks = (await import('../builtinTracks')).BUILTIN_TRACKS;
});

describe('the built-in tracks', () => {
  it('are the four Goldberg pairs, in album order', () => {
    expect(tracks.map((track) => track.id)).toEqual([
      'builtin-bach-goldberg-var-01-02',
      'builtin-bach-goldberg-var-04-05',
      'builtin-bach-goldberg-var-07-08',
      'builtin-bach-goldberg-var-18-19',
    ]);
    expect(tracks.map((track) => track.title)).toEqual([
      'Bach, Goldberg Variations, BWV 988: Variations 1 and 2',
      'Bach, Goldberg Variations, BWV 988: Variations 4 and 5',
      'Bach, Goldberg Variations, BWV 988: Variations 7 and 8',
      'Bach, Goldberg Variations, BWV 988: Variations 18 and 19',
    ]);
  });

  it('match the id list the preferences read, and the default track is one of them', () => {
    expect(tracks.map((track) => track.id)).toEqual([...BUILTIN_TRACK_IDS]);
    expect(BUILTIN_TRACK_IDS).toContain(DEFAULT_BUILTIN_TRACK_ID);
  });

  it('credit the performer, the source and the licence as legal-compliance recorded them', () => {
    for (const track of tracks) {
      expect(track.performer).toBe('Kimiko Ishizaka, piano');
      expect(track.source).toBe('Open Goldberg Variations via Wikimedia Commons');
      expect(track.license).toBe('CC0 1.0 (public domain)');
    }
  });

  it('each has its own bundled audio file', () => {
    expect(new Set(tracks.map((track) => track.asset)).size).toBe(tracks.length);
    expect(tracks.every((track) => typeof track.asset === 'number')).toBe(true);
  });

  it('bundle exactly the files in assets/music, and no file that is not there', () => {
    const named = [...readFileSync(CATALOG_SOURCE, 'utf8').matchAll(/assets\/music\/([\w.-]+\.m4a)/g)].map((match) => match[1]);
    expect(named).toHaveLength(tracks.length);
    expect(named.every((file) => existsSync(join(MUSIC_DIR, file)))).toBe(true);
    expect(readdirSync(MUSIC_DIR).sort()).toEqual([...named].sort());
  });

  it('weigh 7 MB or less in all', () => {
    const total = readdirSync(MUSIC_DIR).reduce((sum, file) => sum + readFileSync(join(MUSIC_DIR, file)).length, 0);
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
  });
});

describe('the built-in tracks\' lengths', () => {
  it('are saved for every track, as a positive number of ms', () => {
    for (const track of tracks) {
      expect(Number.isFinite(track.durationMs), track.id).toBe(true);
      expect(track.durationMs, track.id).toBeGreaterThan(0);
    }
  });

  it('are the lengths ffprobe read from the bundled files', () => {
    expect(Object.fromEntries(tracks.map((track) => [track.id, track.durationMs]))).toEqual({
      'builtin-bach-goldberg-var-01-02': 240_100,
      'builtin-bach-goldberg-var-04-05': 163_600,
      'builtin-bach-goldberg-var-07-08': 249_600,
      'builtin-bach-goldberg-var-18-19': 195_100,
    });
  });
});

describe('a phone that turned off one of the earlier three tracks', () => {
  const OLD_IDS = [
    'builtin-chopin-nocturne-op-posth-72-no-1',
    'builtin-beethoven-pathetique-adagio-cantabile',
    'builtin-chopin-nocturne-op-15-no-2',
  ];

  it('still gets all four new tracks, on', () => {
    const prefs = cleanMusicPrefs({ isOn: true, tracks: [], disabledBuiltinIds: OLD_IDS });
    expect(prefs.disabledBuiltinIds).toEqual(OLD_IDS);
    expect(listPlayableTracks(prefs, tracks).map((track) => track.id)).toEqual(tracks.map((track) => track.id));
  });

  it('keeps a new track off when it was turned off after the update', () => {
    const prefs = cleanMusicPrefs({ isOn: true, tracks: [], disabledBuiltinIds: [...OLD_IDS, 'builtin-bach-goldberg-var-04-05'] });
    expect(listPlayableTracks(prefs, tracks).map((track) => track.id)).toEqual([
      'builtin-bach-goldberg-var-01-02',
      'builtin-bach-goldberg-var-07-08',
      'builtin-bach-goldberg-var-18-19',
    ]);
  });
});

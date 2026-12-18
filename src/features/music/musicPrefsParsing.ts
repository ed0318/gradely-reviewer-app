import type { MusicPrefs, MusicTrack, RepeatMode } from '@/features/preferences/preferenceTypes';
import { checkMusicLink } from './checkMusicLink';
import { MAX_MUSIC_FILES, MAX_MUSIC_TITLE_LENGTH, MAX_MUSIC_TRACKS, MUSIC_FOLDER } from './musicLimits';

/**
 * Turning the `music` group of the preferences file into values the app can trust, field by field, like the rest of
 * the file: a stray value falls back to its own default and one bad track is dropped without the others.
 */

export const DEFAULT_MUSIC_PREFS: MusicPrefs = {
  isOn: false,
  tracks: [],
  disabledBuiltinIds: [],
  isShuffleOn: false,
  repeat: 'all',
};

const REPEAT_MODES: readonly RepeatMode[] = ['off', 'all', 'one'];
/** Far above the built-in tracks (a handful), so only a corrupt file reaches it. */
const MAX_DISABLED_BUILTINS = 100;
/** A copied song is always `music/<id>.<ext>`: anything else would point outside the folder. */
const SAFE_FILE_SOURCE = new RegExp(`^${MUSIC_FOLDER}/[A-Za-z0-9_-]{1,64}\\.[A-Za-z0-9]{1,5}$`);

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanTrack(value: unknown): MusicTrack | null {
  if (!isObject(value)) return null;
  const { id, kind, title, source, isOn, addedAt } = value;
  if (typeof id !== 'string' || id === '' || id.length > 64) return null;
  if (typeof source !== 'string') return null;
  if (kind !== 'file' && kind !== 'link') return null;
  if (kind === 'file' ? !SAFE_FILE_SOURCE.test(source) : !checkMusicLink(source, { allowOgg: true }).ok) return null;
  const name = typeof title === 'string' ? title.trim().slice(0, MAX_MUSIC_TITLE_LENGTH) : '';
  return {
    id,
    kind,
    title: name === '' ? 'Untitled' : name,
    source,
    isOn: typeof isOn === 'boolean' ? isOn : true,
    addedAt: typeof addedAt === 'number' && Number.isFinite(addedAt) ? addedAt : 0,
  };
}

/** The caps are kept on read too: the first 30 files and 100 entries stay, in order. Ids are unique. */
function cleanTracks(value: unknown): MusicTrack[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const kept: MusicTrack[] = [];
  let fileCount = 0;
  for (const entry of value) {
    if (kept.length >= MAX_MUSIC_TRACKS) break;
    const track = cleanTrack(entry);
    if (!track || seen.has(track.id)) continue;
    if (track.kind === 'file') {
      if (fileCount >= MAX_MUSIC_FILES) continue;
      fileCount += 1;
    }
    seen.add(track.id);
    kept.push(track);
  }
  return kept;
}

export function cleanMusicPrefs(value: unknown): MusicPrefs {
  if (!isObject(value)) return DEFAULT_MUSIC_PREFS;
  const defaults = DEFAULT_MUSIC_PREFS;
  const disabled = Array.isArray(value.disabledBuiltinIds) ? value.disabledBuiltinIds : [];
  return {
    isOn: typeof value.isOn === 'boolean' ? value.isOn : defaults.isOn,
    tracks: cleanTracks(value.tracks),
    disabledBuiltinIds: [...new Set(disabled.filter((id): id is string => typeof id === 'string' && id !== ''))].slice(0, MAX_DISABLED_BUILTINS),
    isShuffleOn: typeof value.isShuffleOn === 'boolean' ? value.isShuffleOn : defaults.isShuffleOn,
    repeat: REPEAT_MODES.find((mode) => mode === value.repeat) ?? defaults.repeat,
  };
}

import type { MusicPrefs } from '@/features/preferences/preferenceTypes';
import type { BuiltinTrack } from './builtinTracks';

/** One track the player may play, in play-list order. `source` is a bundled asset number, a path under the documents folder, or an https URL. */
export type PlayableTrack = { id: string; title: string; kind: 'builtin' | 'file' | 'link'; source: number | string; durationMs?: number };

/** The built-in tracks that are not turned off, then the person's tracks that are on, in the order they were added. */
export function listPlayableTracks(prefs: MusicPrefs, builtins: readonly BuiltinTrack[]): PlayableTrack[] {
  const turnedOff = new Set(prefs.disabledBuiltinIds);
  const fromBuiltins = builtins
    .filter((track) => !turnedOff.has(track.id))
    .map((track): PlayableTrack => ({ id: track.id, title: track.title, kind: 'builtin', source: track.asset }));
  const fromPerson = prefs.tracks.filter((track) => track.isOn).map((track): PlayableTrack => ({ id: track.id, title: track.title, kind: track.kind, source: track.source, ...(track.durationMs !== undefined ? { durationMs: track.durationMs } : {}) }));
  return [...fromBuiltins, ...fromPerson];
}

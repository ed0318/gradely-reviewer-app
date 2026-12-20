import { Platform } from 'react-native';
import { createId } from '@/lib/ids';
import { serverNow } from '@/lib/serverClock';
import { applySavedPreferences } from '@/features/preferences/preferenceQueries';
import { readPreferences, updatePreferences } from '@/features/preferences/preferenceFiles';
import type { MusicPrefs, MusicTrack, Preferences } from '@/features/preferences/preferenceTypes';
import { checkMusicLink, titleFromMusicLink, type MusicLinkCheck } from './checkMusicLink';
import { checkMusicFileCaps, pickMusicExtension, titleFromMusicFileName } from './musicFileRules';
import { deleteMusicFile, discardCachedFile, readCachedFileSize, resolveMusicFileUri, storeMusicFile } from './musicFiles';
import { measureAudioDurationMs } from './measureAudioDuration';
import { MAX_MUSIC_TITLE_LENGTH, MAX_MUSIC_TRACKS } from './musicLimits';

/**
 * Saving the music preferences and changing the track list. Each change reads the file as it is on disk and changes
 * only the music group, then puts the saved preferences straight into the query Settings reads (no read).
 */

/** A song being added waits this long for its length; one that is slower is added without it, and the Music screen measures it later. */
const ADD_MEASURE_TIMEOUT_MS = 1_500;

export type PickedAudio = { uri: string; name: string };

export type MusicFileRefusal = { name: string; reason: 'too_big' | 'too_many' | 'list_full' | 'copy_failed' };

export type AddMusicFilesOutcome = { added: MusicTrack[]; refused: MusicFileRefusal[] };

export type AddMusicLinkOutcome = { ok: true; track: MusicTrack } | Exclude<MusicLinkCheck, { ok: true }> | { ok: false; reason: 'list_full' | 'duplicate' };

type MusicChoices = Pick<MusicPrefs, 'isOn' | 'isShuffleOn' | 'repeat'>;

const countFiles = (tracks: readonly MusicTrack[]): number => tracks.filter((track) => track.kind === 'file').length;

/** `isChoice` false is for what the phone worked out itself (a measured length): it does not count as the person choosing their music. */
async function changeMusic(update: (music: MusicPrefs) => MusicPrefs, { isChoice = true }: { isChoice?: boolean } = {}): Promise<Preferences> {
  // A change the person makes is their own choice, so the exam music plays as they chose it (see examAudioMode).
  const saved = await updatePreferences((current) => {
    const music = update(current.music);
    return { ...current, music: isChoice ? { ...music, hasChosenMusic: true } : music };
  });
  applySavedPreferences(saved);
  return saved;
}

/** Tracks whose length is already saved, or being saved, this session: a track that plays again does not write again. */
const lengthsSaved = new Set<string>();

/**
 * Saves a track's measured length. Not a choice of the person's, so `hasChosenMusic` stays as it was. Keeps a length
 * already saved, and does nothing for a track that is gone. Rejects when the file cannot be written.
 */
export async function saveTrackDuration(trackId: string, durationMs: number): Promise<void> {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || lengthsSaved.has(trackId)) return;
  lengthsSaved.add(trackId);
  try {
    await changeMusic(
      (music) => ({ ...music, tracks: music.tracks.map((track) => (track.id === trackId && track.durationMs === undefined ? { ...track, durationMs: Math.round(durationMs) } : track)) }),
      { isChoice: false },
    );
  } catch (error) {
    lengthsSaved.delete(trackId);
    throw error;
  }
}

/** The switch, shuffle and repeat. Rejects when the file cannot be written, so the caller can say so. */
export async function saveMusicChoice(choice: Partial<MusicChoices>): Promise<void> {
  await changeMusic((music) => ({ ...music, ...choice }));
}

/**
 * Adds links from the person's typing: checks the address (https, not a streaming service, an audio extension) and
 * the list's cap, then saves. Rejects only when the file cannot be written.
 */
export async function addMusicLink(input: string): Promise<AddMusicLinkOutcome> {
  const checked = checkMusicLink(input, { allowOgg: Platform.OS === 'android' });
  if (!checked.ok) return checked;
  const track: MusicTrack = {
    id: createId(),
    kind: 'link',
    title: titleFromMusicLink(checked.url, MAX_MUSIC_TITLE_LENGTH),
    source: checked.url,
    isOn: true,
    addedAt: serverNow(),
  };
  let isDuplicate = false;
  const saved = await changeMusic((music) => {
    isDuplicate = music.tracks.some((kept) => kept.kind === 'link' && kept.source === track.source);
    return isDuplicate || music.tracks.length >= MAX_MUSIC_TRACKS ? music : { ...music, tracks: [...music.tracks, track] };
  });
  if (saved.music.tracks.some((kept) => kept.id === track.id)) return { ok: true, track };
  return { ok: false, reason: isDuplicate ? 'duplicate' : 'list_full' };
}

/**
 * Copies songs the person picked into the app, one at a time, each against the caps as they stand then (25 MB a
 * song, 30 songs, 100 entries). A song that is refused or cannot be copied leaves nothing behind, and the others
 * still go in. Never rejects.
 */
export async function addMusicFiles(picked: readonly PickedAudio[]): Promise<AddMusicFilesOutcome> {
  const outcome: AddMusicFilesOutcome = { added: [], refused: [] };
  let counts = { fileCount: 0, trackCount: 0 };
  try {
    const { music } = await readPreferences();
    counts = { fileCount: countFiles(music.tracks), trackCount: music.tracks.length };
  } catch (error) {
    console.warn('[reviewer] music list not read', error);
  }
  for (const audio of picked) {
    const sizeBytes = readCachedFileSize(audio.uri);
    if (sizeBytes === null) {
      outcome.refused.push({ name: audio.name, reason: 'copy_failed' });
      discardCachedFile(audio.uri);
      continue;
    }
    const caps = checkMusicFileCaps({ sizeBytes }, counts);
    if (!caps.ok) {
      outcome.refused.push({ name: audio.name, reason: caps.reason });
      discardCachedFile(audio.uri);
      continue;
    }
    const result = await addOneFile(audio);
    if (result.ok) {
      outcome.added.push(result.track);
      counts = { fileCount: counts.fileCount + 1, trackCount: counts.trackCount + 1 };
    } else {
      outcome.refused.push({ name: audio.name, reason: result.reason });
    }
  }
  return outcome;
}

async function addOneFile(audio: PickedAudio): Promise<{ ok: true; track: MusicTrack } | { ok: false; reason: MusicFileRefusal['reason'] }> {
  const id = createId();
  let source: string;
  try {
    source = storeMusicFile(audio.uri, id, pickMusicExtension(audio.name));
  } catch (error) {
    console.warn('[reviewer] music file not copied', error);
    return { ok: false, reason: 'copy_failed' };
  }
  try {
    // A song that cannot be measured is added without a length; the Music screen measures it later.
    const durationMs = await measureAudioDurationMs(resolveMusicFileUri(source), undefined, ADD_MEASURE_TIMEOUT_MS);
    const track: MusicTrack = { id, kind: 'file', title: titleFromMusicFileName(audio.name), source, isOn: true, addedAt: serverNow(), ...(durationMs !== null ? { durationMs } : {}) };
    // The caps are judged again against the list on disk, in case another change got in since they were counted.
    const saved = await changeMusic((music) => (isRoomFor(music) ? { ...music, tracks: [...music.tracks, track] } : music));
    if (saved.music.tracks.some((kept) => kept.id === id)) return { ok: true, track };
    deleteMusicFile(source);
    const caps = checkMusicFileCaps({ sizeBytes: 0 }, { fileCount: countFiles(saved.music.tracks), trackCount: saved.music.tracks.length });
    return { ok: false, reason: caps.ok ? 'copy_failed' : caps.reason };
  } catch (error) {
    console.warn('[reviewer] music track not saved', error);
    deleteMusicFile(source);
    return { ok: false, reason: 'copy_failed' };
  }
}

function isRoomFor(music: MusicPrefs): boolean {
  return checkMusicFileCaps({ sizeBytes: 0 }, { fileCount: countFiles(music.tracks), trackCount: music.tracks.length }).ok;
}

/** Takes a track off the list and, for a song from the phone, deletes the app's copy (never the original). Rejects when the list cannot be saved. */
export async function removeMusicTrack(trackId: string): Promise<void> {
  const taken: MusicTrack[] = [];
  await changeMusic((music) => {
    taken.push(...music.tracks.filter((track) => track.id === trackId));
    return { ...music, tracks: music.tracks.filter((track) => track.id !== trackId) };
  });
  for (const track of taken) if (track.kind === 'file') deleteMusicFile(track.source);
}

/** Turns one of the person's tracks on or off for the exam list. Rejects when the file cannot be written. */
export async function saveTrackSwitch(trackId: string, isOn: boolean): Promise<void> {
  await changeMusic((music) => ({ ...music, tracks: music.tracks.map((track) => (track.id === trackId ? { ...track, isOn } : track)) }));
}

/** Turns one built-in track on or off: a turned-off one is remembered by id. Rejects when the file cannot be written. */
export async function saveBuiltinSwitch(builtinId: string, isOn: boolean): Promise<void> {
  await changeMusic((music) => {
    const rest = music.disabledBuiltinIds.filter((id) => id !== builtinId);
    return { ...music, disabledBuiltinIds: isOn ? rest : [...rest, builtinId] };
  });
}

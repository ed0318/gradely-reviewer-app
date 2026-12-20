import type { RepeatMode } from '@/features/preferences/preferenceTypes';
import { formatTrackDuration } from './formatTrackDuration';
import { MAX_MUSIC_FILES, MAX_MUSIC_TRACKS } from './musicLimits';
import type { AddMusicLinkOutcome, MusicFileRefusal } from './musicActions';

/** The words of the music screens; every string is in the table in `docs/specs/reviewer-music-copy.md`. */

export const describeMusicSummary = (isOn: boolean, playableCount: number): string => (!isOn ? 'Off' : `On · ${playableCount} ${playableCount === 1 ? 'track' : 'tracks'}`);

export const REPEAT_LABELS: Record<RepeatMode, string> = { off: 'Off', all: 'All tracks', one: 'One track' };

export const describeFileRefusal = (refusal: MusicFileRefusal): string => {
  switch (refusal.reason) {
    case 'too_big':
      return `“${refusal.name}” is over 25 MB. Pick a smaller file.`;
    case 'too_many':
      return `You can add up to ${MAX_MUSIC_FILES} songs from your phone. Remove one to add another.`;
    case 'list_full':
      return `Your list is full (${MAX_MUSIC_TRACKS} tracks). Remove one to add another.`;
    case 'copy_failed':
      return `Could not add “${refusal.name}”. Check that your phone has free space, then try again.`;
  }
};

export const describeAdded = (count: number): string => (count === 1 ? 'Song added' : `${count} songs added`);

/** One line per refused file, three at most, then "and N more". */
export function describeRefusals(refusals: readonly MusicFileRefusal[]): string[] {
  const lines = refusals.slice(0, 3).map(describeFileRefusal);
  return refusals.length > 3 ? [...lines, `and ${refusals.length - 3} more`] : lines;
}

type RefusedLink = Exclude<AddMusicLinkOutcome, { ok: true }>;
export const describeLinkRefusal = (refusal: RefusedLink): string => {
  switch (refusal.reason) {
    case 'not_https':
      return 'The link must start with https://. Links that start with http:// cannot be used.';
    case 'streaming_service':
      return 'Links from YouTube, Spotify, Apple Music, SoundCloud and Facebook cannot be played here. Use a direct link to an audio file, or add a song from your phone.';
    case 'invalid':
      return 'This is not a link to an audio file. Use a link that ends in .mp3, .m4a, .aac or .wav.';
    case 'list_full':
      return `Your list is full (${MAX_MUSIC_TRACKS} tracks). Remove one to add another.`;
    case 'duplicate':
      return 'This link is already in your list.';
  }
};

/** The preview button's spoken label: Play starts the track, Stop ends it (also while it is still loading). */
export const describePreviewLabel = (title: string, isPreviewing: boolean): string => `${isPreviewing ? 'Stop' : 'Play'} ${title}`;

export const PREVIEW_NEEDS_INTERNET = 'Links need the internet.';

export type TrackStatus = { kind: 'builtin' | 'file' | 'link'; hasFailed: boolean; isOffline: boolean; sizeText?: string; durationMs?: number };

/** The line under a track's title: what it is, its length when known, a song's size, and whether it is the rust "cannot play" mark (words carry the meaning, not colour). */
export function describeTrackSubtitle(track: TrackStatus): { text: string; isProblem: boolean } {
  if (track.hasFailed) return { text: 'Cannot play', isProblem: true };
  const what = track.kind === 'link' ? (track.isOffline ? 'Needs internet' : 'Link') : track.kind === 'builtin' ? 'Built-in piano' : 'On this phone';
  const parts = [what, formatTrackDuration(track.durationMs), track.kind === 'file' ? track.sizeText : undefined];
  return { text: parts.filter((part): part is string => Boolean(part)).join(' · '), isProblem: false };
}

export type HeaderMusicState = 'playing' | 'paused' | 'loading' | 'off' | 'nothing';

/** The header button's spoken label: "Music player" plus the state in words (copy doc base, ui doc states). */
export const describeHeaderMusic = (state: HeaderMusicState): string =>
  ({ playing: 'Music player, playing', paused: 'Music player, paused', loading: 'Music player, loading', off: 'Music player, off for this exam', nothing: 'Music player, nothing to play' })[state];

export const describeRepeatPill = (repeat: RepeatMode): string => `Repeat: ${repeat}`;
export const describeRepeatSpoken = (repeat: RepeatMode): string => ({ off: 'Repeat, off', all: 'Repeat, all tracks', one: 'Repeat, one track' })[repeat];
export const nextRepeatMode = (repeat: RepeatMode): RepeatMode => ({ off: 'all', all: 'one', one: 'off' } as const)[repeat];

/** Which of the five header states the music is in. */
export function describeExamMusicState(music: { isTurnedOffForThisExam: boolean; isNothingPlayable: boolean; isPlaying: boolean; isLoading: boolean }): HeaderMusicState {
  if (music.isTurnedOffForThisExam) return 'off';
  if (music.isNothingPlayable) return 'nothing';
  if (music.isPlaying) return 'playing';
  return music.isLoading ? 'loading' : 'paused';
}

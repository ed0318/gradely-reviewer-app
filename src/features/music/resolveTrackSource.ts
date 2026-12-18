import type { PlayableTrack } from './listPlayableTracks';
import { resolveMusicFileUri } from './musicFiles';

/** What the player is given for a track: a bundled asset's number, a copied song's file URI, or the link as saved. */
export function resolveTrackSource(track: PlayableTrack): string | number {
  return track.kind === 'file' && typeof track.source === 'string' ? resolveMusicFileUri(track.source) : track.source;
}

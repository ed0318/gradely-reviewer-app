/**
 * Tracks that could not be played in this app session (a file that will not decode, a link that did not load).
 * Memory only, never the preferences file: a one-off failure must not brand a song for ever, so a restart clears
 * it, and a track that plays later clears its own mark. The exam's player writes it; Settings › Music and the
 * player's Sheet read it.
 */
let failedIds: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function replace(next: ReadonlySet<string>): void {
  failedIds = next;
  for (const listener of [...listeners]) listener();
}

export function rememberMusicFailure(trackId: string): void {
  if (failedIds.has(trackId)) return;
  replace(new Set([...failedIds, trackId]));
}

export function forgetMusicFailure(trackId: string): void {
  if (!failedIds.has(trackId)) return;
  replace(new Set([...failedIds].filter((id) => id !== trackId)));
}

/** The same Set object until something changes, so it can be a store snapshot. */
export function getFailedMusicTrackIds(): ReadonlySet<string> {
  return failedIds;
}

export function subscribeToMusicFailures(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: the session starts clean. */
export function clearMusicFailures(): void {
  replace(new Set());
}

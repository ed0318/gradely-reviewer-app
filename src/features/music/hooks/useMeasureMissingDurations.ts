import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import type { MusicTrack } from '@/features/preferences/preferenceTypes';
import { measureAudioDurationMs } from '../measureAudioDuration';
import { saveTrackDuration } from '../musicActions';
import { resolveMusicFileUri } from '../musicFiles';

/**
 * Settings › Music: songs saved before lengths were kept (or whose first measuring failed) get theirs read in the
 * background, one at a time, while the screen is in front. Leaving the screen, or covering it, stops the work at once.
 * A song whose measuring ended without a length is not tried again until the screen is opened anew; one that was cut short is. Links are never measured here:
 * opening the screen does not use the network. Sets no state, so nothing can be set after the screen is gone.
 */
export function useMeasureMissingDurations(tracks: readonly MusicTrack[], isReady: boolean): void {
  const tracksRef = useRef(tracks);
  useEffect(() => {
    tracksRef.current = tracks;
  });
  const triedIdsRef = useRef(new Set<string>());
  // The list of songs still to measure: the work starts over only when this changes (after each saved length).
  const pendingKey = tracks
    .filter((track) => track.kind === 'file' && track.durationMs === undefined)
    .map((track) => track.id)
    .join('|');

  useFocusEffect(
    useCallback(() => {
      if (!isReady || pendingKey === '') return;
      const controller = new AbortController();
      const { signal } = controller;
      void (async () => {
        for (const track of tracksRef.current) {
          if (signal.aborted) return;
          if (track.kind !== 'file' || track.durationMs !== undefined || triedIdsRef.current.has(track.id)) continue;
          const durationMs = await measureAudioDurationMs(resolveMusicFileUri(track.source), signal);
          // Tried only once the measuring ran to its end: one cut short (the list changed, or the screen was covered) is measured next time.
          if (signal.aborted) return;
          triedIdsRef.current.add(track.id);
          if (durationMs !== null) await saveTrackDuration(track.id, durationMs).catch((error: unknown) => console.warn('[reviewer] track length not saved', error));
        }
      })();
      return () => controller.abort();
    }, [isReady, pendingKey]),
  );
}

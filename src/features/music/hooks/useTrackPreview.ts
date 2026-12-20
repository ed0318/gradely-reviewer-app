import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { applyMusicAudioMode, applyQuietAudioMode } from '../examAudioMode';
import type { PlayableTrack } from '../listPlayableTracks';
import { forgetMusicFailure, rememberMusicFailure } from '../musicFailureMemory';
import { saveTrackDuration } from '../musicActions';
import { createMusicEngine, type MusicEngine } from '../musicEngine';
import { resolveTrackSource } from '../resolveTrackSource';
import { useIsAppInBackground } from './useIsAppInBackground';

/** `loading`: asked to play, no sound yet. `playing`: sound is coming out. A row with no preview is `idle`. */
export type PreviewPhase = 'idle' | 'loading' | 'playing';

type Preview = { trackId: string; phase: Exclude<PreviewPhase, 'idle'> };

/**
 * Settings › Music: listen to one track before choosing it. One engine at a time, made on Play and released on Stop,
 * so nothing lingers: another track's Play replaces it, and it stops when the track ends or fails, when the screen
 * loses focus or unmounts (an exam opening on top included), and when the app goes to the background.
 * It works whether or not the track's switch is on. A track that cannot load is marked "Cannot play" like an exam's.
 */
export function useTrackPreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const isMountedRef = useIsMountedRef();
  const activeRef = useRef<{ engine: MusicEngine; trackId: string } | null>(null);
  const isInBackground = useIsAppInBackground();

  /** Releases the engine and puts the audio session back. Returns false when nothing was playing. */
  const release = useCallback((): boolean => {
    const active = activeRef.current;
    if (!active) return false;
    activeRef.current = null;
    active.engine.release();
    void applyQuietAudioMode();
    return true;
  }, []);

  const stop = useCallback(() => {
    if (release() && isMountedRef.current) setPreview(null);
  }, [release, isMountedRef]);

  const toggle = useCallback(
    (track: PlayableTrack) => {
      if (activeRef.current?.trackId === track.id) return stop();
      release();
      const trackId = track.id;
      try {
        const engine = createMusicEngine({
          onPlayingChange: (isPlaying) => {
            if (activeRef.current?.engine !== engine || !isPlaying) return;
            forgetMusicFailure(trackId);
            if (isMountedRef.current) setPreview({ trackId, phase: 'playing' });
          },
          onEnded: () => {
            if (activeRef.current?.engine === engine) stop();
          },
          onDuration: (durationMs) => {
            if (activeRef.current?.engine !== engine || track.kind === 'builtin' || track.durationMs !== undefined) return;
            void saveTrackDuration(trackId, durationMs).catch((error: unknown) => console.warn('[reviewer] track length not saved', error));
          },
          onFailed: () => {
            if (activeRef.current?.engine !== engine) return;
            rememberMusicFailure(trackId);
            stop();
          },
        });
        activeRef.current = { engine, trackId };
        setPreview({ trackId, phase: 'loading' });
        // The session is in music mode before the engine plays: Android takes the audio focus on `play`, not before.
        void applyMusicAudioMode().then(() => {
          if (activeRef.current?.engine !== engine) return;
          engine.load(resolveTrackSource(track));
          engine.play();
        });
      } catch (error) {
        // A phone that cannot make an audio player has no preview; the screen goes on.
        console.warn('[reviewer] music preview not started', error);
        // An earlier track was already released above, so `stop` may have nothing to release: clear the row here too.
        stop();
        if (isMountedRef.current) setPreview(null);
      }
    },
    [release, stop, isMountedRef],
  );

  useFocusEffect(useCallback(() => stop, [stop]));
  useEffect(() => {
    if (isInBackground) stop();
  }, [isInBackground, stop]);

  return { previewId: preview?.trackId ?? null, previewPhase: (preview?.phase ?? 'idle') as PreviewPhase, togglePreview: toggle, stopPreview: stop };
}

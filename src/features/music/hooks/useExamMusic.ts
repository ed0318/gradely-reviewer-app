import { useCallback, useEffect, useRef, useState } from 'react';
import { isServerLastUnreachable } from '@/api/connectivity';
import { usePreferences } from '@/features/preferences/hooks/usePreferences';
import type { RepeatMode } from '@/features/preferences/preferenceTypes';
import { applyMusicAudioMode, applyQuietAudioMode } from '../examAudioMode';
import { ExamMusicPlayer, type ExamMusicSnapshot } from '../examMusicPlayer';
import { BUILTIN_TRACKS } from '../builtinTracks';
import { listPlayableTracks } from '../listPlayableTracks';
import { saveMusicChoice, saveTrackDuration } from '../musicActions';
import { forgetMusicFailure, rememberMusicFailure } from '../musicFailureMemory';
import { createMusicEngine } from '../musicEngine';
import { resolveTrackSource } from '../resolveTrackSource';
import { useIsAppInBackground } from './useIsAppInBackground';

export type ExamMusicControls = ExamMusicSnapshot & {
  /** "Music during exams" is on in Settings: the header button shows. */
  isEnabled: boolean;
  /** The person turned music off for this exam, from the Sheet. */
  isTurnedOffForThisExam: boolean;
  isShuffleOn: boolean;
  repeat: RepeatMode;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  toggleShuffle: () => void;
  setRepeat: (repeat: RepeatMode) => void;
  /** Fades out and stops. The setting itself stays on. */
  turnOffForThisExam: () => void;
  turnOnForThisExam: () => void;
};

const NO_MUSIC: ExamMusicSnapshot = {
  currentTrack: null,
  isPlaying: false,
  isPausedByPerson: false,
  failedTrackIds: [],
  isNothingPlayable: true,
  isLoading: false,
  position: 0,
  trackCount: 0,
  isSkippingLinks: false,
};

function setAudioModeForSound(wantsSound: boolean, options: { afterFade: boolean }, hasChosenMusic: boolean): void {
  void (wantsSound ? applyMusicAudioMode({ respectSilentSwitch: !hasChosenMusic }) : applyQuietAudioMode(options));
}

/**
 * Music on the exam screen (D-B2, D-B4). It starts with the screen when "Music during exams" is on, plays only while
 * the screen is in front, the clock is running and the app is in the foreground, and fades out and releases its one
 * player when the screen closes. Shuffle and Repeat are the Settings values: changing them here saves them there.
 * It also sets the audio session for the screen: music mode only while sound is wanted (obeying the silent switch until the person has changed a music setting), so the Next tick mixes with the person's own music and obeys the silent switch otherwise.
 *
 * @param isScreenActive false once the sitting is over (Submit has begun): the music fades out and stops.
 * @param isClockRunning the exam clock: false while a dialog, another screen or a pause holds it, and music waits with it.
 */
export function useExamMusic(isScreenActive: boolean, isClockRunning: boolean): ExamMusicControls {
  const { status, preferences } = usePreferences();
  const { music } = preferences;
  const isInBackground = useIsAppInBackground();
  const [isTurnedOff, setIsTurnedOff] = useState(false);
  const [snapshot, setSnapshot] = useState<ExamMusicSnapshot>(NO_MUSIC);
  const playerRef = useRef<ExamMusicPlayer | null>(null);

  const tracks = listPlayableTracks(music, BUILTIN_TRACKS);
  // The player is rebuilt only when the play-list itself changes, never when Shuffle or Repeat are saved.
  const playlistKey = tracks.map((track) => `${track.id}|${String(track.source)}`).join('\n');
  const isEnabled = status === 'ready' && music.isOn;
  const hasSession = isEnabled && !isTurnedOff && tracks.length > 0;
  const latestRef = useRef({ tracks, repeat: music.repeat, isShuffleOn: music.isShuffleOn, hasChosenMusic: music.hasChosenMusic });
  useEffect(() => {
    latestRef.current = { tracks, repeat: music.repeat, isShuffleOn: music.isShuffleOn, hasChosenMusic: music.hasChosenMusic };
  });

  // The audio session starts quiet each time the screen opens (the ad SDK may have changed it); the player asks for music
  // mode only while it wants sound, and the quiet mode comes back when the screen closes. Leaving music mode after a fade
  // waits for the fade, so the silent switch does not cut it off.
  useEffect(() => {
    void applyQuietAudioMode();
    return () => void applyQuietAudioMode({ afterFade: playerRef.current !== null });
  }, []);

  // The one player, made when there is music to play and faded out and released when there is not or the screen closes.
  useEffect(() => {
    if (!hasSession) return;
    let made: ExamMusicPlayer | null = null;
    try {
      made = new ExamMusicPlayer({
        tracks: latestRef.current.tracks,
        repeat: latestRef.current.repeat,
        isShuffleOn: latestRef.current.isShuffleOn,
        random: Math.random,
        isOffline: isServerLastUnreachable,
        createEngine: createMusicEngine,
        resolveSource: resolveTrackSource,
        onTrackFailed: rememberMusicFailure,
        onTrackPlayed: forgetMusicFailure,
        onTrackDuration: (trackId, durationMs) => void saveTrackDuration(trackId, durationMs).catch((error: unknown) => console.warn('[reviewer] track length not saved', error)),
        onChange: setSnapshot,
        onWantsSoundChange: (wantsSound, options) => setAudioModeForSound(wantsSound, options, latestRef.current.hasChosenMusic),
      });
      playerRef.current = made;
      made.start();
    } catch (error) {
      // A phone that cannot make an audio player has no music (the snapshot stays the no-music one it began with); the exam goes on.
      console.warn('[reviewer] exam music not started', error);
      playerRef.current = null;
      made?.dispose();
      return;
    }
    const player = made;
    return () => {
      playerRef.current = null;
      player.dispose();
    };
  }, [hasSession, playlistKey]);

  const canPlay = isScreenActive && isClockRunning && !isInBackground;
  useEffect(() => {
    playerRef.current?.setCanPlay(canPlay, !isScreenActive);
  }, [canPlay, isScreenActive, hasSession, playlistKey]);

  useEffect(() => {
    playerRef.current?.setShuffle(music.isShuffleOn);
  }, [music.isShuffleOn]);
  useEffect(() => {
    playerRef.current?.setRepeat(music.repeat);
  }, [music.repeat]);

  const togglePlay = useCallback(() => playerRef.current?.togglePlay(), []);
  const next = useCallback(() => playerRef.current?.next(), []);
  const previous = useCallback(() => playerRef.current?.previous(), []);
  // On the exam screen a failed save is only logged: the exam goes on, and Settings shows the saved values.
  const saveChoice = useCallback((choice: Parameters<typeof saveMusicChoice>[0]) => void saveMusicChoice(choice).catch((error: unknown) => console.warn('[reviewer] music choice not saved', error)), []);
  const toggleShuffle = useCallback(() => saveChoice({ isShuffleOn: !music.isShuffleOn }), [saveChoice, music.isShuffleOn]);
  const setRepeat = useCallback((repeat: RepeatMode) => saveChoice({ repeat }), [saveChoice]);
  const turnOffForThisExam = useCallback(() => setIsTurnedOff(true), []);
  const turnOnForThisExam = useCallback(() => setIsTurnedOff(false), []);

  return {
    ...(hasSession ? snapshot : NO_MUSIC),
    isEnabled,
    isTurnedOffForThisExam: isTurnedOff,
    isShuffleOn: music.isShuffleOn,
    repeat: music.repeat,
    togglePlay,
    next,
    previous,
    toggleShuffle,
    setRepeat,
    turnOffForThisExam,
    turnOnForThisExam,
  };
}

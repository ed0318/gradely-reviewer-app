import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { usePreferences } from '@/features/preferences/hooks/usePreferences';
import { useIsServerUnreachable } from '@/state/useIsServerUnreachable';
import { BUILTIN_TRACKS } from '../builtinTracks';
import { forgetMusicFailure } from '../musicFailureMemory';
import { readMusicFileSizeText } from '../musicFiles';
import { addMusicFiles, addMusicLink, removeMusicTrack, saveBuiltinSwitch, saveMusicChoice, saveTrackSwitch, type AddMusicLinkOutcome } from '../musicActions';
import { MAX_MUSIC_FILES, MAX_MUSIC_TRACKS } from '../musicLimits';
import { listPlayableTracks } from '../listPlayableTracks';
import { pickMusicFiles } from '../pickMusicFiles';
import { describeAdded, describeRefusals, PREVIEW_NEEDS_INTERNET } from '../musicWording';
import { useFailedMusicTrackIds } from './useFailedMusicTrackIds';
import { useMeasureMissingDurations } from './useMeasureMissingDurations';
import { useTrackPages } from './useTrackPages';
import { useTrackPreview } from './useTrackPreview';
import type { PlayableTrack } from '../listPlayableTracks';
import type { RepeatMode } from '@/features/preferences/preferenceTypes';

/** One line for the status slot: what the last action did. A new action replaces it. */
export type MusicStatus = { tone: 'neutral' | 'warn'; lines: string[] } | null;

const SAVE_FAILED = 'Could not save that change. Try again.';

/** Settings › Music: the preferences, the tracks' marks, and every action the screen can take. */
export function useMusicScreen() {
  const { status, preferences } = usePreferences();
  const { music } = preferences;
  const failedIds = useFailedMusicTrackIds();
  const isOffline = useIsServerUnreachable();
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const [isAdding, setIsAddingRaw] = useState(false);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [message, setMessageRaw] = useState<MusicStatus>(null);
  const isMountedRef = useIsMountedRef();
  const setIsAdding = useCallback((next: boolean) => void (isMountedRef.current && setIsAddingRaw(next)), [isMountedRef]);
  // A song can still be copying when the person leaves; nothing is set once the screen is gone.
  const setMessage = useCallback((next: MusicStatus) => void (isMountedRef.current && setMessageRaw(next)), [isMountedRef]);

  const isReady = status === 'ready';
  useMeasureMissingDurations(music.tracks, isReady);
  const trackPages = useTrackPages(music.tracks.length, isReady);
  const { offset: pageOffset, visibleCount } = trackPages;
  const visibleTracks = useMemo(() => music.tracks.slice(pageOffset, pageOffset + visibleCount), [music.tracks, pageOffset, visibleCount]);

  const fileCount = music.tracks.filter((track) => track.kind === 'file').length;
  const isListFull = music.tracks.length >= MAX_MUSIC_TRACKS;
  const playableCount = useMemo(() => listPlayableTracks(music, BUILTIN_TRACKS).length, [music]);
  const hasLink = music.tracks.some((track) => track.kind === 'link');
  // Read from disk once per change of the list, not each time a row is drawn: "4.2 MB" for each song that can be read.
  const fileSizeTexts = useMemo(() => {
    const texts: Record<string, string> = {};
    for (const track of music.tracks) {
      const text = track.kind === 'file' ? readMusicFileSizeText(track.source) : undefined;
      if (text !== undefined) texts[track.id] = text;
    }
    return texts;
  }, [music.tracks]);
  // The rows' Remove button holds one stable function and looks the track up here, so a change to one row redraws only that row.
  const tracksRef = useRef(music.tracks);
  useEffect(() => {
    tracksRef.current = music.tracks;
  });

  const { previewId, previewPhase, togglePreview: toggleTrackPreview, stopPreview } = useTrackPreview();
  // The remove confirm runs later, so it reads the preview as it is then, not as it was when the dialog opened.
  const previewIdRef = useRef(previewId);
  useEffect(() => {
    previewIdRef.current = previewId;
  });
  /** Play or Stop: a built-in track or one of the person's, switch on or off. A link needs the internet to start. */
  const togglePreview = useCallback(
    (trackId: string) => {
      const builtin = BUILTIN_TRACKS.find((candidate) => candidate.id === trackId);
      const own = tracksRef.current.find((candidate) => candidate.id === trackId);
      const track: PlayableTrack | null = builtin
        ? { id: builtin.id, title: builtin.title, kind: 'builtin', source: builtin.asset }
        : own
          ? { id: own.id, title: own.title, kind: own.kind, source: own.source, ...(own.durationMs !== undefined ? { durationMs: own.durationMs } : {}) }
          : null;
      if (!track) return;
      if (track.kind === 'link' && isOffline && previewId !== trackId) return setMessage({ tone: 'warn', lines: [PREVIEW_NEEDS_INTERNET] });
      setMessage(null);
      toggleTrackPreview(track);
    },
    [isOffline, previewId, setMessage, toggleTrackPreview],
  );

  const clearMessage = useCallback(() => setMessage(null), [setMessage]);
  const attempt = useCallback(async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (error) {
      console.warn('[reviewer] music change not saved', error);
      setMessage({ tone: 'warn', lines: [SAVE_FAILED] });
    }
  }, [setMessage]);

  const addSongs = useCallback(async () => {
    setMessage(null);
    setIsAdding(true);
    try {
      const picked = await pickMusicFiles();
      if (picked === null) return;
      const outcome = await addMusicFiles(picked);
      if (outcome.refused.length > 0) setMessage({ tone: 'warn', lines: [...describeRefusals(outcome.refused), ...(outcome.added.length > 0 ? [describeAdded(outcome.added.length)] : [])] });
      else if (outcome.added.length > 0) setMessage({ tone: 'neutral', lines: [describeAdded(outcome.added.length)] });
    } catch (error) {
      console.warn('[reviewer] songs not picked', error);
      setMessage({ tone: 'warn', lines: [SAVE_FAILED] });
    } finally {
      setIsAdding(false);
    }
  }, [setIsAdding, setMessage]);

  /** Resolves to the refusal to show in the dialog, or null when the link was added. */
  const addLink = useCallback(async (text: string): Promise<Exclude<AddMusicLinkOutcome, { ok: true }> | null> => {
    const outcome = await addMusicLink(text);
    if (!outcome.ok) return outcome;
    setIsLinkOpen(false);
    setMessage({ tone: 'neutral', lines: ['Link added'] });
    return null;
  }, [setMessage]);

  const requestRemove = useCallback(
    (trackId: string) => {
      const track = tracksRef.current.find((candidate) => candidate.id === trackId);
      if (!track) return;
      const { title, kind } = track;
      confirmDelete({
        title: 'Remove this track?',
        cascadeHeading: 'WHAT HAPPENS',
        cascadeItems:
          kind === 'file'
            ? [{ label: `“${title}” is taken off your list`, detail: 'The copy saved in Gradely Reviewer is deleted. Your original song is not touched.' }]
            : [{ label: `“${title}” is taken off your list`, detail: 'Only the link is removed. The audio on that site is not touched.' }],
        confirmLabel: 'Remove track',
        confirmWord: null,
        warning: null,
        tone: 'danger',
        onConfirm: () => {
          // Stop first: the song's file is deleted by the removal, and it must not be under a playing player.
          if (previewIdRef.current === trackId) stopPreview();
          void attempt(async () => {
            await removeMusicTrack(trackId);
            forgetMusicFailure(trackId);
            setMessage({ tone: 'neutral', lines: ['Track removed'] });
          });
        },
      });
    },
    [attempt, confirmDelete, setMessage, stopPreview],
  );

  return {
    isReady,
    music,
    visibleTracks,
    /** The Prev / Next row under "Your tracks": drawn only when there is more than one page. */
    trackPager: {
      isShown: trackPages.isPaged,
      rangeText: trackPages.rangeText,
      spokenRangeText: trackPages.spokenRangeText,
      hasPrevious: trackPages.hasPrevious,
      hasNext: trackPages.hasNext,
      goPrevious: trackPages.goPrevious,
      goNext: trackPages.goNext,
    },
    failedIds,
    previewId,
    previewPhase,
    togglePreview,
    isOffline,
    fileSizeTexts,
    isAdding,
    isLinkOpen,
    message,
    fileCount,
    playableCount,
    hasLink,
    isSongsFull: fileCount >= MAX_MUSIC_FILES || isListFull,
    isLinksFull: isListFull,
    isIos: Platform.OS === 'ios',
    isNothingOn: music.isOn && playableCount === 0,
    confirmModal,
    clearMessage,
    openLink: useCallback(() => setIsLinkOpen(true), []),
    closeLink: useCallback(() => setIsLinkOpen(false), []),
    addSongs,
    addLink,
    requestRemove,
    setMusicOn: useCallback((isOn: boolean) => void attempt(() => saveMusicChoice({ isOn })), [attempt]),
    setShuffle: useCallback((isShuffleOn: boolean) => void attempt(() => saveMusicChoice({ isShuffleOn })), [attempt]),
    setRepeat: useCallback((repeat: RepeatMode) => void attempt(() => saveMusicChoice({ repeat })), [attempt]),
    setTrackOn: useCallback((id: string, isOn: boolean) => void attempt(() => saveTrackSwitch(id, isOn)), [attempt]),
    setBuiltinOn: useCallback((id: string, isOn: boolean) => void attempt(() => saveBuiltinSwitch(id, isOn)), [attempt]),
  };
}

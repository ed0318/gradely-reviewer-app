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
import { describeAdded, describeRefusals } from '../musicWording';
import { useFailedMusicTrackIds } from './useFailedMusicTrackIds';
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
          void attempt(async () => {
            await removeMusicTrack(trackId);
            forgetMusicFailure(trackId);
            setMessage({ tone: 'neutral', lines: ['Track removed'] });
          });
        },
      });
    },
    [attempt, confirmDelete, setMessage],
  );

  return {
    isReady: status === 'ready',
    music,
    failedIds,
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

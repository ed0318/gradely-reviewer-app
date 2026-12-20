import type { RepeatMode } from '@/features/preferences/preferenceTypes';
import type { PlayableTrack } from './listPlayableTracks';
import type { CreateMusicEngine, MusicEngine } from './musicEngine';
import { buildPlayOrder, nextPlayableIndex, previousPlayableIndex } from './trackOrder';

export type ExamMusicSnapshot = {
  currentTrack: PlayableTrack | null;
  /** Sound is coming out right now. */
  isPlaying: boolean;
  /** The person pressed Pause: it stays paused until they press Play, whatever else changes. */
  isPausedByPerson: boolean;
  /** Tracks that could not be loaded or decoded in this sitting. */
  failedTrackIds: readonly string[];
  /** Every track is failed or needs the internet, or there are none. */
  isNothingPlayable: boolean;
  /** The sitting wants sound but none has come yet: the first track is loading. */
  isLoading: boolean;
  /** The current track's place in the list, 1-based, and the list's length: "2 of 5". */
  position: number;
  trackCount: number;
  /** A link is being passed over because the phone is offline. */
  isSkippingLinks: boolean;
  /** How many links that have not failed are being passed over while offline. Absent counts as one when `isSkippingLinks`. */
  offlineLinkCount?: number;
};

export type ExamMusicPlayerDeps = {
  tracks: readonly PlayableTrack[];
  repeat: RepeatMode;
  isShuffleOn: boolean;
  random: () => number;
  /** A link cannot play without the internet; it is skipped, silently. */
  isOffline: () => boolean;
  createEngine: CreateMusicEngine;
  /** The player's source for a track: the bundled asset, the song's file URI, or the link. */
  resolveSource: (track: PlayableTrack) => string | number;
  /** A track failed to load or decode: remembered for the app session, for the "Cannot play" mark. */
  onTrackFailed: (trackId: string) => void;
  /** A track played: any earlier mark on it is cleared. */
  onTrackPlayed: (trackId: string) => void;
  /** The current track says how long it is. Called for a track of the person's whose length is not saved yet. */
  onTrackDuration?: (trackId: string, durationMs: number) => void;
  onChange: (snapshot: ExamMusicSnapshot) => void;
  /**
   * The player starts or stops wanting sound: playing, or about to, and not paused by the person (the clock, the
   * background and a finished list stop it wanting too). Called before the engine is told to play, so the audio
   * session is in music mode by then (Android takes the audio focus when `play` is called, not before). With
   * `afterFade` the sound is fading out and the session should wait for the fade to finish.
   */
  onWantsSoundChange?: (wantsSound: boolean, options: { afterFade: boolean }) => void;
};

type AppliedState = 'play' | 'pause' | 'fade';

/**
 * One sitting's music: the play order, which track is current, and what to do when one ends, fails or is skipped
 * (D-B1, D-B2). It holds no React state; `onChange` hands the screen a fresh snapshot after every change.
 * `setCanPlay` is the screen's side: whether the exam is in front, the clock running and the app in the foreground.
 */
export class ExamMusicPlayer {
  private readonly engine: MusicEngine;
  private order: number[];
  private repeat: RepeatMode;
  private currentIndex = -1;
  private canPlay = false;
  private isPausedByPerson = false;
  /** The last track ended with repeat off, or the last playable one failed: nothing is queued until Play is pressed. */
  private isStopped = false;
  private isPlaying = false;
  /** The current track has made sound since it was loaded: after that, silence is a stop (a call, Siri), not loading. */
  private hasStarted = false;
  private isDisposed = false;
  private applied: AppliedState | null = null;
  private wantsSound = false;
  private readonly failedIds = new Set<string>();

  constructor(private readonly deps: ExamMusicPlayerDeps) {
    this.repeat = deps.repeat;
    this.order = buildPlayOrder(deps.tracks.length, deps.isShuffleOn, deps.random);
    this.engine = deps.createEngine({
      onEnded: () => this.handleEnded(),
      onFailed: () => this.handleFailed(),
      onPlayingChange: (isPlaying) => this.handlePlayingChange(isPlaying),
      onDuration: (durationMs) => this.handleDuration(durationMs),
    });
  }

  /** Loads the first track of the order that can play. */
  start(): void {
    const first = this.firstPlayable();
    if (first === null) this.isStopped = true;
    else this.begin(first);
    this.emit();
  }

  /** The screen's say: false pauses at once, or fades out first when `shouldFade` (the exam is closing). */
  setCanPlay(canPlay: boolean, shouldFade: boolean): void {
    this.canPlay = canPlay;
    if (this.applyPlayState(shouldFade)) this.emit();
  }

  togglePlay(): void {
    if (this.isDisposed) return;
    if (this.shouldPlay && this.hasStarted && !this.isPlaying) {
      // Something else took the sound (a call, Siri) and we still want it: one tap starts it, it does not pause.
      this.engine.play();
    } else if (this.isStopped) {
      const first = this.firstPlayable();
      if (first === null) return;
      this.isPausedByPerson = false;
      this.begin(first);
    } else {
      this.isPausedByPerson = !this.isPausedByPerson;
      this.applyPlayState(false);
    }
    this.emit();
  }

  /** The next track, wrapping from the last to the first whatever Repeat says: the person asked for it. */
  next(): void {
    this.skipTo((from) => nextPlayableIndex(from, this.deps.tracks.length, 'all', this.order, this.isSkipped));
  }

  previous(): void {
    this.skipTo((from) => previousPlayableIndex(from, this.deps.tracks.length, this.order, this.isSkipped));
  }

  /** A shuffle keeps the track now playing and mixes the rest. */
  setShuffle(isShuffleOn: boolean): void {
    if (this.isDisposed) return;
    this.order = buildPlayOrder(this.deps.tracks.length, isShuffleOn, this.deps.random, this.currentIndex >= 0 ? this.currentIndex : undefined);
  }

  setRepeat(repeat: RepeatMode): void {
    this.repeat = repeat;
  }

  /** Fades out, stops and releases the player. Nothing is reported after this. */
  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.engine.fadeOutAndRelease();
    this.setWantsSound(false, true);
  }

  private readonly isSkipped = (index: number): boolean => {
    const track = this.deps.tracks[index];
    return this.failedIds.has(track.id) || (track.kind === 'link' && this.deps.isOffline());
  };

  private get shouldPlay(): boolean {
    return this.canPlay && !this.isPausedByPerson && !this.isStopped && this.currentIndex >= 0;
  }

  private firstPlayable(): number | null {
    const [front] = this.order;
    if (front === undefined) return null;
    if (!this.isSkipped(front)) return front;
    return this.pickNext(front, 'all');
  }

  /** The next playable track, skipping silently over failed ones and over links while offline. */
  private pickNext(from: number, repeat: RepeatMode): number | null {
    return nextPlayableIndex(from, this.deps.tracks.length, repeat, this.order, this.isSkipped);
  }

  private skipTo(choose: (from: number) => number | null): void {
    if (this.isDisposed || this.deps.tracks.length === 0) return;
    const target = choose(this.currentIndex);
    if (target === null) return;
    this.isPausedByPerson = false;
    this.begin(target);
    this.emit();
  }

  private begin(index: number): void {
    this.currentIndex = index;
    this.isStopped = false;
    this.hasStarted = false;
    this.engine.load(this.deps.resolveSource(this.deps.tracks[index]));
    this.applied = null;
    this.applyPlayState(false);
  }

  /** Tells the engine what it should be doing now. True when that is a change. */
  private applyPlayState(shouldFade: boolean): boolean {
    if (this.isDisposed) return false;
    const next: AppliedState = this.shouldPlay ? 'play' : shouldFade ? 'fade' : 'pause';
    if (next === this.applied) return false;
    this.applied = next;
    if (next === 'play') {
      this.setWantsSound(true, false);
      this.engine.play();
    } else {
      if (next === 'fade') this.engine.fadeOutAndPause();
      else this.engine.pause();
      this.setWantsSound(false, next === 'fade');
    }
    return true;
  }

  private setWantsSound(wantsSound: boolean, afterFade: boolean): void {
    if (wantsSound === this.wantsSound) return;
    this.wantsSound = wantsSound;
    this.deps.onWantsSoundChange?.(wantsSound, { afterFade });
  }

  private handleEnded(): void {
    if (this.isDisposed) return;
    const next = this.pickNext(this.currentIndex, this.repeat);
    if (next === null) {
      this.isStopped = true;
      this.applyPlayState(false);
    } else {
      this.begin(next);
    }
    this.emit();
  }

  private handleFailed(): void {
    if (this.isDisposed) return;
    const failed = this.deps.tracks[this.currentIndex];
    // A link that did not load while the phone is flagged offline needs the internet; it is not a bad file, so it is not marked.
    if (failed.kind !== 'link' || !this.deps.isOffline()) {
      this.failedIds.add(failed.id);
      this.deps.onTrackFailed(failed.id);
    }
    const next = this.pickNext(this.currentIndex, this.repeat);
    if (next === null) {
      this.isStopped = true;
      this.applyPlayState(false);
    } else {
      this.begin(next);
    }
    this.emit();
  }

  private handleDuration(durationMs: number): void {
    if (this.isDisposed || this.currentIndex < 0) return;
    const track = this.deps.tracks[this.currentIndex];
    if (track.kind !== 'builtin' && track.durationMs === undefined) this.deps.onTrackDuration?.(track.id, durationMs);
  }

  private handlePlayingChange(isPlaying: boolean): void {
    if (this.isDisposed || isPlaying === this.isPlaying) return;
    this.isPlaying = isPlaying;
    if (isPlaying) this.hasStarted = true;
    if (isPlaying && this.currentIndex >= 0) {
      const played = this.deps.tracks[this.currentIndex].id;
      this.failedIds.delete(played);
      this.deps.onTrackPlayed(played);
    }
    this.emit();
  }

  private emit(): void {
    if (this.isDisposed) return;
    const offlineLinks = this.deps.isOffline() ? this.deps.tracks.filter((track) => track.kind === 'link' && !this.failedIds.has(track.id)).length : 0;
    this.deps.onChange({
      currentTrack: this.currentIndex >= 0 ? this.deps.tracks[this.currentIndex] : null,
      isPlaying: this.isPlaying,
      isPausedByPerson: this.isPausedByPerson,
      failedTrackIds: [...this.failedIds],
      isNothingPlayable: !this.deps.tracks.some((_, index) => !this.isSkipped(index)),
      isLoading: this.shouldPlay && !this.isPlaying && !this.hasStarted,
      position: this.currentIndex + 1,
      trackCount: this.deps.tracks.length,
      isSkippingLinks: offlineLinks > 0,
      offlineLinkCount: offlineLinks,
    });
  }
}

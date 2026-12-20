import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';

/** The fade when music stops for good (D-B2). */
export const MUSIC_FADE_MS = 500;
/** A track that has not loaded by then is skipped and marked (D-B1). */
export const MUSIC_LOAD_TIMEOUT_MS = 10_000;
const FADE_STEP_MS = 50;

export type MusicEngineEvents = {
  /** The track played to its end. */
  onEnded: () => void;
  /** The track could not be loaded or decoded, or did not load in time. Once per `load`. */
  onFailed: () => void;
  /** The sound started or stopped, from any cause (a phone call pauses it too). */
  onPlayingChange: (isPlaying: boolean) => void;
  /** The loaded track's length in ms, once per `load`, when the player knows it. */
  onDuration?: (durationMs: number) => void;
};

/**
 * One expo-audio player, the only one music uses. It plays one track at a time, fades out when asked, and is
 * released for good by `release` or `fadeOutAndRelease`: after that every call does nothing. It never starts
 * sound the caller did not ask for: a status that says it is playing when `play` was not the last word (a
 * phone call that ended, an Android audio-focus gain) is paused again.
 */
export type MusicEngine = {
  load: (source: string | number) => void;
  play: () => void;
  pause: () => void;
  fadeOutAndPause: () => void;
  release: () => void;
  fadeOutAndRelease: () => void;
};

export type CreateMusicEngine = (events: MusicEngineEvents) => MusicEngine;

export const createMusicEngine: CreateMusicEngine = (events) => {
  const player: AudioPlayer = createAudioPlayer(null, { updateInterval: 250 });
  let isReleased = false;
  let wantsPlay = false;
  let isPlayingNow = false;
  let hasFinished = false;
  let hasFailed = false;
  let hasReportedDuration = false;
  let isFading = false;
  let loadTimer: ReturnType<typeof setTimeout> | null = null;
  let fadeTimer: ReturnType<typeof setInterval> | null = null;

  const attempt = (what: string, work: () => void) => {
    try {
      work();
    } catch (error) {
      console.warn(`[reviewer] music ${what} failed`, error);
    }
  };

  const isPlayerReady = (): boolean => {
    try {
      return player.isLoaded;
    } catch (error) {
      console.warn('[reviewer] music load state not read', error);
      return false;
    }
  };

  const stopLoadTimer = () => {
    if (loadTimer !== null) clearTimeout(loadTimer);
    loadTimer = null;
  };
  const stopFade = () => {
    if (fadeTimer !== null) clearInterval(fadeTimer);
    fadeTimer = null;
    isFading = false;
  };
  const fail = () => {
    stopLoadTimer();
    if (hasFailed || isReleased) return;
    hasFailed = true;
    wantsPlay = false;
    attempt('pause', () => player.pause());
    events.onFailed();
  };

  const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (isReleased) return;
    if (status.error) return fail();
    // A status that was sent just before `replace` can arrive after it still saying "loaded" for the old track, so the
    // player is asked now: only a track that is ready in the player itself cancels the load timeout.
    if (loadTimer !== null && status.isLoaded && isPlayerReady()) stopLoadTimer();
    if (!hasReportedDuration && status.isLoaded && status.duration > 0 && Number.isFinite(status.duration) && isPlayerReady()) {
      hasReportedDuration = true;
      events.onDuration?.(Math.round(status.duration * 1000));
    }
    if (status.playing && !wantsPlay && !isFading) attempt('pause', () => player.pause());
    const isPlaying = status.playing && (wantsPlay || isFading);
    if (isPlaying !== isPlayingNow) {
      isPlayingNow = isPlaying;
      events.onPlayingChange(isPlaying);
    }
    if (status.didJustFinish && !hasFinished) {
      hasFinished = true;
      stopLoadTimer();
      wantsPlay = false;
      events.onEnded();
    }
  });

  /** Steps the volume to nothing over the fade, then runs `done`. Sound that is not playing skips the fade. */
  const fadeOut = (done: () => void) => {
    stopFade();
    if (!isPlayingNow) {
      wantsPlay = false;
      return done();
    }
    isFading = true;
    const steps = Math.round(MUSIC_FADE_MS / FADE_STEP_MS);
    let startVolume = 1;
    attempt('volume', () => {
      startVolume = Math.min(1, Math.max(0, player.volume));
    });
    let step = 0;
    fadeTimer = setInterval(() => {
      step += 1;
      attempt('fade', () => {
        player.volume = Math.max(0, startVolume * (1 - step / steps));
      });
      if (step < steps) return;
      stopFade();
      wantsPlay = false;
      done();
    }, FADE_STEP_MS);
  };

  const pauseNow = () => {
    attempt('pause', () => player.pause());
    if (isPlayingNow) {
      isPlayingNow = false;
      events.onPlayingChange(false);
    }
  };

  const release = () => {
    if (isReleased) return;
    isReleased = true;
    stopLoadTimer();
    stopFade();
    subscription.remove();
    // `remove` only takes the player off expo-audio's list: the native player, and its sound, live on until the JS
    // object is garbage-collected. So the sound is stopped first, and `release` lets the native player go for good.
    attempt('pause', () => player.pause());
    attempt('remove', () => player.remove());
    attempt('release', () => player.release());
  };

  return {
    load(source) {
      if (isReleased) return;
      stopLoadTimer();
      stopFade();
      hasFinished = false;
      hasFailed = false;
      hasReportedDuration = false;
      wantsPlay = false;
      attempt('load', () => {
        player.volume = 1;
        player.replace(source);
      });
      loadTimer = setTimeout(fail, MUSIC_LOAD_TIMEOUT_MS);
    },
    play() {
      if (isReleased) return;
      stopFade();
      wantsPlay = true;
      attempt('play', () => {
        player.volume = 1;
        player.play();
      });
    },
    pause() {
      if (isReleased) return;
      stopFade();
      wantsPlay = false;
      pauseNow();
    },
    fadeOutAndPause() {
      if (isReleased) return;
      fadeOut(() => {
        pauseNow();
        attempt('volume', () => {
          player.volume = 1;
        });
      });
    },
    release,
    fadeOutAndRelease() {
      if (isReleased) return;
      fadeOut(release);
    },
  };
};

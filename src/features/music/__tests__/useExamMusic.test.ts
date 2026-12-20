import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicPrefs } from '@/features/preferences/preferenceTypes';
import { DEFAULT_MUSIC_PREFS } from '../musicPrefsParsing';
import type { MusicEngine, MusicEngineEvents } from '../musicEngine';

/** The exam screen's music: when it starts, what pauses it, and that it is let go of when the screen closes. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const held = vi.hoisted(() => ({
  status: 'ready' as 'ready' | 'loading',
  music: null as unknown as MusicPrefs,
  engines: [] as Array<{ calls: string[]; events: MusicEngineEvents }>,
  modes: [] as string[],
  isEngineBroken: false,
  order: [] as string[],
  saved: [] as unknown[],
  lengths: [] as Array<[string, number]>,
}));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: held.status, preferences: { music: held.music } }) }));
vi.mock('../examAudioMode', () => ({
  applyMusicAudioMode: async (options?: { respectSilentSwitch?: boolean }) => void (held.modes.push(options?.respectSilentSwitch ? 'music, silent switch obeyed' : 'music'), held.order.push('music')),
  applyQuietAudioMode: async (options?: { afterFade?: boolean }) => void (held.modes.push(options?.afterFade ? 'quiet after fade' : 'quiet'), held.order.push('quiet')),
}));
vi.mock('../musicActions', () => ({
  saveMusicChoice: async (choice: unknown) => void held.saved.push(choice),
  saveTrackDuration: async (trackId: string, durationMs: number) => void held.lengths.push([trackId, durationMs]),
}));
vi.mock('../builtinTracks', () => ({ BUILTIN_TRACKS: [] }));
vi.mock('../musicFiles', () => ({ resolveMusicFileUri: (source: string) => `file:///documents/${source}` }));
vi.mock('@/api/connectivity', () => ({ isServerLastUnreachable: () => false }));
vi.mock('../musicEngine', () => ({
  createMusicEngine: (events: MusicEngineEvents): MusicEngine => {
    if (held.isEngineBroken) throw new Error('no audio');
    const calls: string[] = [];
    held.engines.push({ calls, events });
    return {
      load: (source) => void calls.push(`load ${String(source)}`),
      play: () => void (calls.push('play'), held.order.push('play')),
      pause: () => void calls.push('pause'),
      fadeOutAndPause: () => void calls.push('fade'),
      release: () => void calls.push('release'),
      fadeOutAndRelease: () => void calls.push('fadeRelease'),
    };
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { useExamMusic } = await import('../hooks/useExamMusic');
const { clearMusicFailures, getFailedMusicTrackIds } = await import('../musicFailureMemory');

const song = (id: string) => ({ id, kind: 'file' as const, title: id, source: `music/${id}.mp3`, isOn: true, addedAt: 0 });
const musicOn = (overrides: Partial<MusicPrefs> = {}): MusicPrefs => ({ ...DEFAULT_MUSIC_PREFS, isOn: true, hasChosenMusic: true, tracks: [song('a'), song('b')], ...overrides });

const open = (isScreenActive = true, isClockRunning = true) => {
  let active = isScreenActive;
  let running = isClockRunning;
  const rendered = renderHook(() => useExamMusic(active, running));
  return {
    rendered,
    set(next: { isScreenActive?: boolean; isClockRunning?: boolean }) {
      active = next.isScreenActive ?? active;
      running = next.isClockRunning ?? running;
      rendered.rerender();
    },
  };
};
const lastCall = () => held.engines.at(-1)?.calls.at(-1);

beforeEach(() => {
  held.status = 'ready';
  held.music = musicOn();
  held.engines.length = 0;
  held.modes.length = 0;
  held.isEngineBroken = false;
  held.order.length = 0;
  held.saved.length = 0;
  held.lengths.length = 0;
  clearMusicFailures();
});
afterEach(() => {
  cleanupHooks();
  emitAppState('active');
});

describe('starting', () => {
  it('starts with the first track when music is on', () => {
    const exam = open();
    expect(held.engines).toHaveLength(1);
    expect(held.engines[0].calls).toEqual(['load file:///documents/music/a.mp3', 'pause', 'play']);
    expect(exam.rendered.result).toMatchObject({ isEnabled: true, isTurnedOffForThisExam: false, currentTrack: { id: 'a' }, isLoading: true });
  });

  it('plays nothing and makes no player when music is off', () => {
    held.music = musicOn({ isOn: false });
    const exam = open();
    expect(held.engines).toHaveLength(0);
    expect(exam.rendered.result).toMatchObject({ isEnabled: false, currentTrack: null, isNothingPlayable: true });
  });

  it('makes no player until the preferences are read', () => {
    held.status = 'loading';
    open();
    expect(held.engines).toHaveLength(0);
  });

  it('makes no player when no track is turned on, but still shows the button', () => {
    held.music = musicOn({ tracks: [{ ...song('a'), isOn: false }] });
    const exam = open();
    expect(held.engines).toHaveLength(0);
    expect(exam.rendered.result).toMatchObject({ isEnabled: true, isNothingPlayable: true });
  });
});

describe('a track\'s length', () => {
  it('is saved when the track playing says how long it is', () => {
    open();
    held.engines[0].events.onDuration?.(192_000);
    expect(held.lengths).toEqual([['a', 192_000]]);
  });
});

describe('the audio session', () => {
  it('is music mode while music plays and quiet mode otherwise, set when the screen opens', () => {
    open();
    expect(held.modes.at(-1)).toBe('music');
    cleanupHooks();
    expect(held.modes.at(-1)).toBe('quiet after fade');
  });

  it('keeps music mode, with the silent switch on, once the person has chosen their music', () => {
    held.music = musicOn({ hasChosenMusic: true });
    open();
    expect(held.modes.at(-1)).toBe('music');
  });

  it('obeys the silent switch while the music is only the default the person never changed', () => {
    held.music = musicOn({ hasChosenMusic: false });
    open();
    expect(held.modes.at(-1)).toBe('music, silent switch obeyed');
  });

  it('is quiet when music is off, so the Next tick mixes and obeys the silent switch', () => {
    held.music = musicOn({ isOn: false });
    open();
    expect(held.modes).toEqual(['quiet']);
  });

  it('is music mode before the player is told to play, so Android takes the audio focus with it', () => {
    open();
    expect(held.order).toEqual(['quiet', 'music', 'play']);
  });

  it('goes quiet while the person has paused, and is music mode again before Play starts the sound', () => {
    const exam = open();
    exam.rendered.result.togglePlay();
    expect(held.order.slice(3)).toEqual(['quiet']);
    exam.rendered.result.togglePlay();
    expect(held.order.slice(3)).toEqual(['quiet', 'music', 'play']);
  });

  it('goes quiet while the clock, a dialog or the background holds the music, and comes back with it', () => {
    const exam = open();
    exam.set({ isClockRunning: false });
    expect(held.modes.at(-1)).toBe('quiet');
    exam.set({ isClockRunning: true });
    expect(held.modes.at(-1)).toBe('music');
    emitAppState('background');
    expect(held.modes.at(-1)).toBe('quiet');
    emitAppState('active');
    expect(held.modes.at(-1)).toBe('music');
  });

  it('goes quiet when no track can play, so a failed list does not stop the person\'s own music', () => {
    held.music = musicOn({ tracks: [song('a')], repeat: 'off' });
    open();
    expect(held.modes.at(-1)).toBe('music');
    held.engines[0].events.onFailed();
    expect(held.modes.at(-1)).toBe('quiet');
  });

  it('goes quiet when the list ends with Repeat off', () => {
    held.music = musicOn({ tracks: [song('a')], repeat: 'off' });
    open();
    held.engines[0].events.onEnded();
    expect(held.modes.at(-1)).toBe('quiet');
  });

  it('waits for the fade before going quiet when the sitting ends', () => {
    const exam = open();
    exam.set({ isScreenActive: false });
    expect(held.modes.at(-1)).toBe('quiet after fade');
  });

  it('has no music, logs it and keeps the exam going when the audio player cannot be made', () => {
    held.isEngineBroken = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let exam: ReturnType<typeof open> | undefined;
    expect(() => {
      exam = open();
    }).not.toThrow();
    expect(warn).toHaveBeenCalled();
    expect(exam?.rendered.result).toMatchObject({ isEnabled: true, currentTrack: null, isNothingPlayable: true, isPlaying: false });
    expect(held.modes).toEqual(['quiet']);
    expect(() => exam?.rendered.result.togglePlay()).not.toThrow();
    warn.mockRestore();
  });
});

describe('what pauses it', () => {
  it('pauses when the clock stops (a dialog, a pause, another screen) and plays again when it runs', () => {
    const exam = open();
    exam.set({ isClockRunning: false });
    expect(lastCall()).toBe('pause');
    exam.set({ isClockRunning: true });
    expect(lastCall()).toBe('play');
  });

  it('pauses in the background and plays again on return', () => {
    open();
    emitAppState('background');
    expect(lastCall()).toBe('pause');
    emitAppState('active');
    expect(lastCall()).toBe('play');
  });

  it('fades out when the sitting is over', () => {
    const exam = open();
    exam.set({ isScreenActive: false });
    expect(lastCall()).toBe('fade');
  });

  it('stops for this exam, then starts again from the Sheet', () => {
    const exam = open();
    exam.rendered.result.turnOffForThisExam();
    expect(held.engines[0].calls.at(-1)).toBe('fadeRelease');
    expect(exam.rendered.result).toMatchObject({ isEnabled: true, isTurnedOffForThisExam: true, currentTrack: null });
    expect(held.modes.at(-1)).toBe('quiet after fade');
    exam.rendered.result.turnOnForThisExam();
    expect(held.engines).toHaveLength(2);
    expect(held.modes.at(-1)).toBe('music');
  });
});

describe('the controls', () => {
  it('play, next and previous act on the player', () => {
    const exam = open();
    exam.rendered.result.next();
    expect(exam.rendered.result.currentTrack?.id).toBe('b');
    exam.rendered.result.previous();
    expect(exam.rendered.result.currentTrack?.id).toBe('a');
    exam.rendered.result.togglePlay();
    expect(exam.rendered.result.isPausedByPerson).toBe(true);
    expect(lastCall()).toBe('pause');
  });

  it('shuffle and repeat are saved as the Settings values, and do not rebuild the player', () => {
    const exam = open();
    exam.rendered.result.toggleShuffle();
    exam.rendered.result.setRepeat('one');
    expect(held.saved).toEqual([{ isShuffleOn: true }, { repeat: 'one' }]);
    held.music = musicOn({ isShuffleOn: true, repeat: 'one' });
    exam.rendered.rerender();
    expect(held.engines).toHaveLength(1);
    expect(held.engines[0].calls.filter((call) => call.startsWith('load'))).toHaveLength(1);
    expect(exam.rendered.result).toMatchObject({ isShuffleOn: true, repeat: 'one' });
  });

  it('records a track that fails for the Settings mark', () => {
    open();
    held.engines[0].events.onFailed();
    expect([...getFailedMusicTrackIds()]).toEqual(['a']);
  });
});

describe('closing the screen', () => {
  it('fades out and releases the one player, and sets nothing after unmount', () => {
    const exam = open();
    exam.rendered.unmount();
    expect(held.engines).toHaveLength(1);
    expect(held.engines[0].calls.at(-1)).toBe('fadeRelease');
    held.engines[0].events.onEnded();
    held.engines[0].events.onPlayingChange(true);
    expect(exam.rendered.setsAfterUnmount).toBe(0);
  });

  it('removes its AppState listener', async () => {
    const { countAppStateListeners } = await import('@/testing/reactNativeStub');
    const before = countAppStateListeners();
    const exam = open();
    expect(countAppStateListeners()).toBe(before + 1);
    exam.rendered.unmount();
    expect(countAppStateListeners()).toBe(before);
  });

  it('makes a new player only when the play-list changes', () => {
    const exam = open();
    held.music = musicOn({ tracks: [song('a'), song('b'), song('c')] });
    exam.rendered.rerender();
    expect(held.engines).toHaveLength(2);
    expect(held.engines[0].calls.at(-1)).toBe('fadeRelease');
  });
});

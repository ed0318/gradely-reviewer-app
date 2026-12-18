import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicPrefs } from '@/features/preferences/preferenceTypes';
import { DEFAULT_MUSIC_PREFS } from '../musicPrefsParsing';
import type { MusicEngine, MusicEngineEvents } from '../musicEngine';
import type { ExamMusicSnapshot } from '../examMusicPlayer';
import type { PlayableTrack } from '../listPlayableTracks';

/**
 * The exam music's life beyond the happy path (D-B2, D-B3, Phase B criteria "Background the app", "Pause the exam
 * clock, or open Quit", "Phone call or Siri interruption"): what happens when two holds overlap, when Submit fails,
 * when a turned-off exam goes to the background, when the screen opens a second time, when a replaced player still
 * reports, and what the person sees after a call stops the sound.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const held = vi.hoisted(() => ({
  music: null as unknown as MusicPrefs,
  engines: [] as Array<{ calls: string[]; events: MusicEngineEvents }>,
  modes: [] as string[],
}));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: 'ready', preferences: { music: held.music } }) }));
vi.mock('../examAudioMode', () => ({
  applyMusicAudioMode: async () => void held.modes.push('music'),
  applyQuietAudioMode: async () => void held.modes.push('quiet'),
}));
vi.mock('../musicActions', () => ({ saveMusicChoice: async () => undefined }));
vi.mock('../builtinTracks', () => ({ BUILTIN_TRACKS: [] }));
vi.mock('../musicFiles', () => ({ resolveMusicFileUri: (source: string) => `file:///documents/${source}` }));
vi.mock('@/api/connectivity', () => ({ isServerLastUnreachable: () => false }));
vi.mock('../musicEngine', () => ({
  createMusicEngine: (events: MusicEngineEvents): MusicEngine => {
    const calls: string[] = [];
    held.engines.push({ calls, events });
    return {
      load: (source) => void calls.push(`load ${String(source)}`),
      play: () => void calls.push('play'),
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
const { ExamMusicPlayer } = await import('../examMusicPlayer');
const { describeExamMusicState } = await import('../musicWording');
const { clearMusicFailures } = await import('../musicFailureMemory');

const song = (id: string) => ({ id, kind: 'file' as const, title: id, source: `music/${id}.mp3`, isOn: true, addedAt: 0 });
const musicOn = (overrides: Partial<MusicPrefs> = {}): MusicPrefs => ({ ...DEFAULT_MUSIC_PREFS, isOn: true, tracks: [song('a'), song('b')], ...overrides });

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
const calls = (engine = 0) => held.engines[engine].calls;
const lastCall = () => held.engines.at(-1)?.calls.at(-1);

beforeEach(() => {
  held.music = musicOn();
  held.engines.length = 0;
  held.modes.length = 0;
  clearMusicFailures();
});
afterEach(() => {
  cleanupHooks();
  emitAppState('active');
});

describe('two holds at once', () => {
  it('stays paused when the app comes back while the Quit dialog is still open, and plays when it closes', () => {
    const exam = open();
    exam.set({ isClockRunning: false });
    emitAppState('background');
    emitAppState('active');
    expect(lastCall()).toBe('pause');
    expect(calls().filter((call) => call === 'play')).toHaveLength(1);
    exam.set({ isClockRunning: true });
    expect(lastCall()).toBe('play');
  });

  it('stays paused when the Quit dialog closes while the app is still in the background', () => {
    const exam = open();
    emitAppState('background');
    exam.set({ isClockRunning: false });
    exam.set({ isClockRunning: true });
    expect(lastCall()).toBe('pause');
    emitAppState('active');
    expect(lastCall()).toBe('play');
  });

  it("keeps the person's Pause through a trip to the background", () => {
    const exam = open();
    exam.rendered.result.togglePlay();
    emitAppState('background');
    emitAppState('active');
    expect(lastCall()).toBe('pause');
    expect(exam.rendered.result.isPausedByPerson).toBe(true);
  });

  it('does not inactive-pause: the notification shade or Control Center leave music playing', () => {
    open();
    const before = calls().length;
    (emitAppState as (state: string) => void)('inactive');
    expect(calls()).toHaveLength(before);
  });
});

describe('Submit', () => {
  it('fades out when Submit begins, and plays again from where it was if the submit fails', () => {
    const exam = open();
    exam.set({ isScreenActive: false, isClockRunning: false });
    expect(lastCall()).toBe('fade');
    exam.set({ isScreenActive: true, isClockRunning: true });
    expect(lastCall()).toBe('play');
    // The same track: nothing was loaded again.
    expect(calls().filter((call) => call.startsWith('load'))).toHaveLength(1);
  });

  it('then fades and releases the one player when Results replaces the screen', () => {
    const exam = open();
    exam.set({ isScreenActive: false, isClockRunning: false });
    exam.rendered.unmount();
    expect(held.engines).toHaveLength(1);
    expect(lastCall()).toBe('fadeRelease');
    expect(held.modes.at(-1)).toBe('quiet');
  });
});

describe('turned off for this exam', () => {
  it('stays silent through the background and back, and makes no new player', () => {
    const exam = open();
    exam.rendered.result.turnOffForThisExam();
    emitAppState('background');
    emitAppState('active');
    exam.set({ isClockRunning: false });
    exam.set({ isClockRunning: true });
    expect(held.engines).toHaveLength(1);
    expect(lastCall()).toBe('fadeRelease');
    expect(describeExamMusicState(exam.rendered.result)).toBe('off');
  });

  it('is forgotten by the next exam: music starts again there', () => {
    open().rendered.result.turnOffForThisExam();
    cleanupHooks();
    open();
    expect(held.engines).toHaveLength(2);
    expect(lastCall()).toBe('play');
  });
});

describe('opening the exam screen again', () => {
  it('sets the music audio mode again each time it opens, in case an ad changed it (D-B3)', () => {
    const first = open();
    first.rendered.unmount();
    open();
    // Each opening starts quiet, then the player asks for music mode; closing puts quiet back.
    expect(held.modes).toEqual(['quiet', 'music', 'quiet', 'quiet', 'quiet', 'music']);
  });
});

describe('a replaced player', () => {
  it('cannot change what the screen shows after the play-list changed', () => {
    const exam = open();
    held.music = musicOn({ tracks: [song('c')] });
    exam.rendered.rerender();
    expect(exam.rendered.result.currentTrack?.id).toBe('c');
    held.engines[0].events.onEnded();
    held.engines[0].events.onFailed();
    held.engines[0].events.onPlayingChange(true);
    expect(exam.rendered.result.currentTrack?.id).toBe('c');
    expect(exam.rendered.result.failedTrackIds).toEqual([]);
    expect(calls(0).filter((call) => call.startsWith('load'))).toHaveLength(1);
  });

  it('sets nothing after unmount when the engine reports late', () => {
    const exam = open();
    const { events } = held.engines[0];
    exam.rendered.unmount();
    events.onFailed();
    events.onEnded();
    events.onPlayingChange(false);
    expect(exam.rendered.setsAfterUnmount).toBe(0);
  });
});

describe('a phone call or Siri', () => {
  const track = (id: string): PlayableTrack => ({ id, title: id, kind: 'file', source: `music/${id}.mp3` });
  const build = () => {
    let latest!: ExamMusicSnapshot;
    let events!: MusicEngineEvents;
    const engineCalls: string[] = [];
    const player = new ExamMusicPlayer({
      tracks: [track('a'), track('b')],
      repeat: 'all',
      isShuffleOn: false,
      random: () => 0,
      isOffline: () => false,
      createEngine: (given) => {
        events = given;
        return {
          load: () => void engineCalls.push('load'),
          play: () => void engineCalls.push('play'),
          pause: () => void engineCalls.push('pause'),
          fadeOutAndPause: () => void engineCalls.push('fade'),
          release: () => void engineCalls.push('release'),
          fadeOutAndRelease: () => void engineCalls.push('fadeRelease'),
        };
      },
      resolveSource: (item) => String(item.source),
      onTrackFailed: () => undefined,
      onTrackPlayed: () => undefined,
      onChange: (snapshot) => {
        latest = snapshot;
      },
    });
    player.start();
    player.setCanPlay(true, false);
    events.onPlayingChange(true);
    return { player, events: () => events, snapshot: () => latest, engineCalls };
  };

  it('shows the music as stopped when a call takes the sound, without asking the engine to play again', () => {
    const setup = build();
    const playsBefore = setup.engineCalls.filter((call) => call === 'play').length;
    // The call: iOS stays "inactive", so the screen still allows play, and the engine says the sound stopped.
    setup.events().onPlayingChange(false);
    expect(setup.snapshot().isPlaying).toBe(false);
    expect(setup.engineCalls.filter((call) => call === 'play')).toHaveLength(playsBefore);
  });

  // Proposed reading of the Phase B criterion: after a call the header and the Sheet must not claim the first track is
  // still loading (the Sheet would show "Loading…" with a Pause button, and need two taps to start again).
  it('does not call the music "loading" after a call stopped it', () => {
    const setup = build();
    setup.events().onPlayingChange(false);
    expect(setup.snapshot().isLoading).toBe(false);
    expect(describeExamMusicState({ ...setup.snapshot(), isTurnedOffForThisExam: false })).not.toBe('loading');
  });
});

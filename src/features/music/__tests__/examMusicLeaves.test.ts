import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicPrefs } from '@/features/preferences/preferenceTypes';
import { DEFAULT_MUSIC_PREFS } from '../musicPrefsParsing';

/** The real hook, player and engine over a stand-in expo-audio: every way out of the exam leaves no sound and no player behind. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const held = vi.hoisted(() => ({ music: null as unknown as MusicPrefs, fakes: [] as Array<ReturnType<typeof import('./fakeAudioPlayer').createFakeAudioPlayer>> }));
vi.mock('expo-audio', async () => {
  const { createFakeAudioPlayer: make } = await import('./fakeAudioPlayer');
  return {
    createAudioPlayer: () => {
      const fake = make();
      held.fakes.push(fake);
      return fake.player;
    },
    setAudioModeAsync: async () => undefined,
  };
});
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: 'ready', preferences: { music: held.music } }) }));
vi.mock('../musicActions', () => ({ saveMusicChoice: async () => undefined }));
vi.mock('../builtinTracks', () => ({ BUILTIN_TRACKS: [] }));
vi.mock('../musicFiles', () => ({ resolveMusicFileUri: (source: string) => `file:///documents/${source}` }));
vi.mock('@/api/connectivity', () => ({ isServerLastUnreachable: () => false }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { useExamMusic } = await import('../hooks/useExamMusic');
const { MUSIC_FADE_MS } = await import('../musicEngine');
const { clearMusicFailures } = await import('../musicFailureMemory');

const song = (id: string) => ({ id, kind: 'file' as const, title: id, source: `music/${id}.mp3`, isOn: true, addedAt: 0 });

const open = () => {
  let active = true;
  let running = true;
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
const startSound = () => held.fakes.at(-1)?.send({ playing: true });
/** Silent and let go: the sound is stopped, the native player is released (remove alone does not stop it), nothing listens. */
const isSilentAndReleased = () => held.fakes.every((fake) => !fake.player.playing && fake.player.release.mock.calls.length === 1 && !fake.hasListener());

beforeEach(() => {
  vi.useFakeTimers();
  held.music = { ...DEFAULT_MUSIC_PREFS, isOn: true, tracks: [song('a'), song('b')] };
  held.fakes.length = 0;
  clearMusicFailures();
});
afterEach(() => {
  cleanupHooks();
  emitAppState('active');
  vi.useRealTimers();
});

describe('leaving the exam', () => {
  it('while music plays: fades, stops and releases the one player', () => {
    const screen = open();
    startSound();
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(held.fakes).toHaveLength(1);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('from the Quit dialog (the clock is held, music paused)', () => {
    const screen = open();
    startSound();
    screen.set({ isClockRunning: false });
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('while the screen goes out of focus under the next one, then unmounts', () => {
    const screen = open();
    startSound();
    screen.set({ isClockRunning: false });
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('after Submit began (the fade is running) and Results replaced the screen', () => {
    const screen = open();
    startSound();
    screen.set({ isScreenActive: false });
    vi.advanceTimersByTime(MUSIC_FADE_MS / 2);
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS * 2);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('from the background', () => {
    const screen = open();
    startSound();
    emitAppState('background');
    screen.rendered.rerender();
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('before the first track has made a sound', () => {
    const screen = open();
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(isSilentAndReleased()).toBe(true);
  });

  it('after the sound was turned off for this exam and on again', () => {
    const screen = open();
    startSound();
    screen.rendered.result.turnOffForThisExam();
    screen.rendered.rerender();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    screen.rendered.result.turnOnForThisExam();
    screen.rendered.rerender();
    startSound();
    screen.rendered.unmount();
    vi.advanceTimersByTime(MUSIC_FADE_MS + 100);
    expect(held.fakes).toHaveLength(2);
    expect(isSilentAndReleased()).toBe(true);
  });
});

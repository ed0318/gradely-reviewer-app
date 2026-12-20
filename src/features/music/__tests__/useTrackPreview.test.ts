import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayableTrack } from '../listPlayableTracks';
import type { MusicEngineEvents } from '../musicEngine';

/**
 * Settings › Music preview: one track at a time, from a Play button. The engine is a stand-in that records what it was
 * told; what is held to account here is when the preview starts, switches and stops, and that nothing is left behind.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const held = vi.hoisted(() => ({ engines: [] as Array<{ events: unknown; load: ReturnType<typeof vi.fn>; play: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> }>, isCreateFailing: false }));
vi.mock('../musicEngine', () => ({
  createMusicEngine: (events: unknown) => {
    if (held.isCreateFailing) throw new Error('no audio');
    const engine = { events, load: vi.fn(), play: vi.fn(), pause: vi.fn(), fadeOutAndPause: vi.fn(), release: vi.fn(), fadeOutAndRelease: vi.fn() };
    held.engines.push(engine);
    return engine;
  },
}));
const mode = vi.hoisted(() => ({ applyMusicAudioMode: vi.fn(async () => undefined), applyQuietAudioMode: vi.fn(async () => undefined) }));
vi.mock('../examAudioMode', () => mode);
const saved = vi.hoisted(() => ({ saveTrackDuration: vi.fn(async (_trackId: string, _durationMs: number) => undefined) }));
vi.mock('../musicActions', () => saved);
vi.mock('../musicFiles', () => ({ resolveMusicFileUri: (source: string) => `file:///docs/${source}` }));

const { renderHook, cleanupHooks, settle } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { clearMusicFailures, getFailedMusicTrackIds, rememberMusicFailure } = await import('../musicFailureMemory');
const { useTrackPreview } = await import('../hooks/useTrackPreview');

const file: PlayableTrack = { id: 'a', title: 'Song a', kind: 'file', source: 'music/a.mp3' };
const builtin: PlayableTrack = { id: 'b', title: 'Piano', kind: 'builtin', source: 7 };
const eventsOf = (index: number) => held.engines[index].events as MusicEngineEvents;
const open = () => renderHook(() => useTrackPreview());

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  held.engines = [];
  held.isCreateFailing = false;
  saved.saveTrackDuration.mockClear();
  mode.applyMusicAudioMode.mockClear();
  mode.applyQuietAudioMode.mockClear();
  clearMusicFailures();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  warn.mockRestore();
});

describe('starting a preview', () => {
  it('loads and plays the track once the audio session is in music mode, and is loading until sound comes', async () => {
    const screen = open();
    expect(screen.result).toMatchObject({ previewId: null, previewPhase: 'idle' });
    screen.result.togglePreview(file);
    expect(screen.result).toMatchObject({ previewId: 'a', previewPhase: 'loading' });
    await settle();
    expect(held.engines).toHaveLength(1);
    expect(held.engines[0].load).toHaveBeenCalledWith('file:///docs/music/a.mp3');
    expect(held.engines[0].play).toHaveBeenCalledOnce();
    eventsOf(0).onPlayingChange(true);
    expect(screen.result).toMatchObject({ previewId: 'a', previewPhase: 'playing' });
  });

  it('plays a built-in track from its bundled asset', async () => {
    const screen = open();
    screen.result.togglePreview(builtin);
    await settle();
    expect(held.engines[0].load).toHaveBeenCalledWith(7);
  });

  it('clears an earlier "Cannot play" mark once the track makes sound', async () => {
    rememberMusicFailure('a');
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    eventsOf(0).onPlayingChange(true);
    expect(getFailedMusicTrackIds().has('a')).toBe(false);
  });
});

describe('a track\'s length', () => {
  const link: PlayableTrack = { id: 'l', title: 'Link', kind: 'link', source: 'https://example.com/l.mp3' };

  it('is saved when a track of the person\'s says how long it is', async () => {
    const screen = open();
    screen.result.togglePreview(link);
    await settle();
    (eventsOf(0) as MusicEngineEvents).onDuration?.(372_000);
    expect(saved.saveTrackDuration).toHaveBeenCalledExactlyOnceWith('l', 372_000);
  });

  it('is not saved for a built-in track, or one that has it already', async () => {
    const screen = open();
    screen.result.togglePreview(builtin);
    await settle();
    eventsOf(0).onDuration?.(240_000);
    screen.result.togglePreview({ ...link, durationMs: 1_000 });
    await settle();
    eventsOf(1).onDuration?.(1_000);
    expect(saved.saveTrackDuration).not.toHaveBeenCalled();
  });

  it('is not saved from a player that has been replaced', async () => {
    const screen = open();
    screen.result.togglePreview(link);
    await settle();
    screen.result.togglePreview(file);
    await settle();
    eventsOf(0).onDuration?.(372_000);
    expect(saved.saveTrackDuration).not.toHaveBeenCalled();
  });

  it('only warns when it cannot be saved', async () => {
    saved.saveTrackDuration.mockRejectedValueOnce(new Error('disk full'));
    const screen = open();
    screen.result.togglePreview(link);
    await settle();
    eventsOf(0).onDuration?.(372_000);
    await settle();
    expect(warn).toHaveBeenCalled();
    expect(screen.result.previewId).toBe('l');
  });
});

describe('one at a time', () => {
  it('stops and releases the first when another track\'s Play is tapped', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    screen.result.togglePreview(builtin);
    await settle();
    expect(held.engines).toHaveLength(2);
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(screen.result.previewId).toBe('b');
    // A late word from the first engine changes nothing.
    eventsOf(0).onPlayingChange(true);
    eventsOf(0).onFailed();
    expect(screen.result).toMatchObject({ previewId: 'b', previewPhase: 'loading' });
    expect(getFailedMusicTrackIds().size).toBe(0);
  });

  it('stops when the same track is tapped again, and puts the audio session back', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    screen.result.togglePreview(file);
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(screen.result).toMatchObject({ previewId: null, previewPhase: 'idle' });
    expect(mode.applyQuietAudioMode).toHaveBeenCalled();
  });

  it('does not play if it was stopped before the audio session was ready', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    screen.result.togglePreview(file);
    await settle();
    expect(held.engines[0].load).not.toHaveBeenCalled();
    expect(held.engines[0].play).not.toHaveBeenCalled();
  });
});

describe('when it ends on its own', () => {
  it('goes back to Play when the track ends', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    eventsOf(0).onEnded();
    expect(screen.result.previewId).toBeNull();
    expect(held.engines[0].release).toHaveBeenCalledOnce();
  });

  it('marks a track that fails to load as Cannot play, and goes back to Play', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    eventsOf(0).onFailed();
    expect(getFailedMusicTrackIds().has('a')).toBe(true);
    expect(screen.result.previewId).toBeNull();
  });

  it('shows nothing and warns when the phone cannot make an audio player', () => {
    held.isCreateFailing = true;
    const screen = open();
    screen.result.togglePreview(file);
    expect(screen.result.previewId).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});

describe('when switching tracks fails', () => {
  it('clears the first track\'s Stop when the player for the next one cannot be made', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    held.isCreateFailing = true;
    screen.result.togglePreview(builtin);
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(screen.result).toMatchObject({ previewId: null, previewPhase: 'idle' });
    expect(warn).toHaveBeenCalled();
  });
});

describe('leaving', () => {
  it('stops when the screen loses focus, such as an exam opening on top', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    screen.blur();
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(screen.result.previewId).toBeNull();
  });

  it('stops when the app goes to the background', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    emitAppState('background');
    screen.rerender();
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(screen.result.previewId).toBeNull();
  });

  it('releases the player on unmount without setting state after it', async () => {
    const screen = open();
    screen.result.togglePreview(file);
    await settle();
    screen.unmount();
    expect(held.engines[0].release).toHaveBeenCalledOnce();
    expect(mode.applyQuietAudioMode).toHaveBeenCalled();
    expect(screen.setsAfterUnmount).toBe(0);
  });

  it('removes its app state listener on unmount', async () => {
    const { countAppStateListeners } = await import('@/testing/reactNativeStub');
    const before = countAppStateListeners();
    const screen = open();
    expect(countAppStateListeners()).toBe(before + 1);
    screen.unmount();
    expect(countAppStateListeners()).toBe(before);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeAudioPlayer } from './fakeAudioPlayer';

let fake = createFakeAudioPlayer();
vi.mock('expo-audio', () => ({ createAudioPlayer: () => fake.player }));

const { createMusicEngine, MUSIC_FADE_MS, MUSIC_LOAD_TIMEOUT_MS } = await import('../musicEngine');

const events = { onEnded: vi.fn(), onFailed: vi.fn(), onPlayingChange: vi.fn(), onDuration: vi.fn() };

beforeEach(() => {
  vi.useFakeTimers();
  fake = createFakeAudioPlayer();
  for (const event of Object.values(events)) event.mockClear();
});
afterEach(() => vi.useRealTimers());

const startPlaying = () => {
  const engine = createMusicEngine(events);
  engine.load('file:///a.mp3');
  engine.play();
  fake.send({ playing: true });
  return engine;
};

describe('the loaded track\'s length', () => {
  it('is reported once per load, in ms, when the player is ready and knows it', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    fake.send({ isLoaded: true, duration: 0 });
    expect(events.onDuration).not.toHaveBeenCalled();
    fake.send({ isLoaded: true, duration: 372.4 });
    fake.send({ isLoaded: true, duration: 372.4 });
    expect(events.onDuration).toHaveBeenCalledOnce();
    expect(events.onDuration).toHaveBeenCalledWith(372_400);
    engine.load('https://example.com/b.mp3');
    fake.send({ isLoaded: true, duration: 61 });
    expect(events.onDuration).toHaveBeenLastCalledWith(61_000);
    expect(events.onDuration).toHaveBeenCalledTimes(2);
  });

  it('is not taken from a status that arrives while the player itself is not loaded', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    fake.player.isLoaded = false;
    fake.send({ isLoaded: true, duration: 200 });
    expect(events.onDuration).not.toHaveBeenCalled();
  });

  it('is not reported after release', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    engine.release();
    fake.send({ isLoaded: true, duration: 200 });
    expect(events.onDuration).not.toHaveBeenCalled();
  });
});

describe('the music engine', () => {
  it('loads a source and plays it at full volume', () => {
    const engine = createMusicEngine(events);
    engine.load(12);
    engine.play();
    expect(fake.player.replace).toHaveBeenCalledWith(12);
    expect(fake.player.play).toHaveBeenCalled();
    expect(fake.player.volume).toBe(1);
    fake.send({ playing: true });
    expect(events.onPlayingChange).toHaveBeenCalledWith(true);
  });

  it('reports the end of a track once', () => {
    startPlaying();
    fake.send({ playing: false, didJustFinish: true });
    fake.send({ playing: false, didJustFinish: true });
    expect(events.onEnded).toHaveBeenCalledTimes(1);
  });

  it('reports a decode error once, and pauses', () => {
    const engine = createMusicEngine(events);
    engine.load('file:///bad.mp3');
    engine.play();
    fake.send({ error: 'bad data', isLoaded: false });
    fake.send({ error: 'bad data', isLoaded: false });
    expect(events.onFailed).toHaveBeenCalledTimes(1);
    expect(fake.player.pause).toHaveBeenCalled();
  });

  it('gives up on a track that has not loaded within 10 seconds', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/slow.mp3');
    vi.advanceTimersByTime(MUSIC_LOAD_TIMEOUT_MS - 1);
    expect(events.onFailed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(events.onFailed).toHaveBeenCalledTimes(1);
  });

  it('does not time out a track that loaded', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/ok.mp3');
    fake.send({ isLoaded: true });
    vi.advanceTimersByTime(MUSIC_LOAD_TIMEOUT_MS * 2);
    expect(events.onFailed).not.toHaveBeenCalled();
  });

  it("is not fooled by a late status that still says loaded for the track before: the player's own state decides", () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    fake.send({ isLoaded: true });
    engine.load('https://example.com/slow.mp3');
    fake.player.isLoaded = false;
    fake.send({ isLoaded: true });
    vi.advanceTimersByTime(MUSIC_LOAD_TIMEOUT_MS);
    expect(events.onFailed).toHaveBeenCalledTimes(1);
  });

  it('does not time out a track that ended before its load was seen', () => {
    const engine = createMusicEngine(events);
    engine.load('file:///tiny.mp3');
    fake.player.isLoaded = false;
    fake.send({ isLoaded: true, didJustFinish: true });
    vi.advanceTimersByTime(MUSIC_LOAD_TIMEOUT_MS * 2);
    expect(events.onFailed).not.toHaveBeenCalled();
  });

  it('pauses sound it was not asked for, such as an audio-focus gain after a call', () => {
    const engine = createMusicEngine(events);
    engine.load('file:///a.mp3');
    engine.play();
    engine.pause();
    fake.player.pause.mockClear();
    fake.send({ playing: true });
    expect(fake.player.pause).toHaveBeenCalledTimes(1);
  });

  it('fades out over 500 ms, then pauses', () => {
    const engine = startPlaying();
    engine.fadeOutAndPause();
    vi.advanceTimersByTime(MUSIC_FADE_MS / 2);
    expect(fake.player.volume).toBeGreaterThan(0);
    expect(fake.player.volume).toBeLessThan(1);
    expect(fake.player.pause).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MUSIC_FADE_MS / 2);
    expect(fake.player.pause).toHaveBeenCalledTimes(1);
    expect(fake.player.volume).toBe(1);
  });

  it('does not cut the fade short when the player reports it is still playing', () => {
    const engine = startPlaying();
    engine.fadeOutAndPause();
    vi.advanceTimersByTime(100);
    fake.send({ playing: true });
    expect(fake.player.pause).not.toHaveBeenCalled();
  });

  it('fades out and releases, leaving no timer and no listener behind', () => {
    const engine = startPlaying();
    engine.fadeOutAndRelease();
    vi.advanceTimersByTime(MUSIC_FADE_MS);
    expect(fake.player.remove).toHaveBeenCalledTimes(1);
    expect(fake.removeListener).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pauses and lets the native player go when it is released: remove alone leaves the sound playing', () => {
    const engine = startPlaying();
    engine.fadeOutAndRelease();
    vi.advanceTimersByTime(MUSIC_FADE_MS);
    expect(fake.player.playing).toBe(false);
    expect(fake.player.pause).toHaveBeenCalled();
    expect(fake.player.release).toHaveBeenCalledTimes(1);
    expect(fake.player.pause.mock.invocationCallOrder[0]).toBeLessThan(fake.player.release.mock.invocationCallOrder[0]);
  });

  it('stops sound that has not been reported yet when it is released (still loading, no status seen)', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    engine.play();
    engine.fadeOutAndRelease();
    expect(fake.player.playing).toBe(false);
    expect(fake.player.release).toHaveBeenCalledTimes(1);
  });

  it('still lets the player go when the volume cannot be read for the fade', () => {
    const engine = startPlaying();
    Object.defineProperty(fake.player, 'volume', {
      get: () => {
        throw new Error('gone');
      },
      set: () => undefined,
      configurable: true,
    });
    engine.fadeOutAndRelease();
    vi.advanceTimersByTime(MUSIC_FADE_MS);
    expect(fake.player.playing).toBe(false);
    expect(fake.player.release).toHaveBeenCalledTimes(1);
  });

  it('releases at once when nothing is playing, and clears the load timer', () => {
    const engine = createMusicEngine(events);
    engine.load('https://example.com/a.mp3');
    engine.fadeOutAndRelease();
    expect(fake.player.remove).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does nothing after it is released', () => {
    const engine = startPlaying();
    engine.release();
    fake.player.play.mockClear();
    fake.player.replace.mockClear();
    engine.play();
    engine.load('file:///b.mp3');
    engine.fadeOutAndRelease();
    expect(fake.player.play).not.toHaveBeenCalled();
    expect(fake.player.replace).not.toHaveBeenCalled();
    expect(fake.player.remove).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('restarts from full volume when played again during a fade', () => {
    const engine = startPlaying();
    engine.fadeOutAndPause();
    vi.advanceTimersByTime(200);
    engine.play();
    vi.advanceTimersByTime(MUSIC_FADE_MS);
    expect(fake.player.volume).toBe(1);
    expect(fake.player.pause).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeAudioPlayer } from './fakeAudioPlayer';

/** The throw-away player that reads a track's length: it resolves once, never plays, and always lets the player go. */

let fake = createFakeAudioPlayer();
const held = vi.hoisted(() => ({ isCreateFailing: false, sources: [] as unknown[] }));
vi.mock('expo-audio', () => ({
  createAudioPlayer: (source: unknown) => {
    if (held.isCreateFailing) throw new Error('no audio');
    held.sources.push(source);
    return fake.player;
  },
}));

const { measureAudioDurationMs, MEASURE_TIMEOUT_MS } = await import('../measureAudioDuration');

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  fake = createFakeAudioPlayer();
  Object.assign(fake.player, { isLoaded: false, duration: 0 });
  held.isCreateFailing = false;
  held.sources = [];
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  warn.mockRestore();
});

const expectLetGo = () => {
  expect(fake.removeListener).toHaveBeenCalledOnce();
  expect(fake.player.remove).toHaveBeenCalledOnce();
  expect(fake.player.release).toHaveBeenCalledOnce();
  expect(fake.player.play).not.toHaveBeenCalled();
};

describe('measuring a track', () => {
  it('resolves with the length in ms once the player has loaded, without playing, and lets the player go', async () => {
    const result = measureAudioDurationMs('file:///docs/music/a.mp3');
    fake.player.isLoaded = true;
    fake.send({ isLoaded: true, duration: 192.4 });
    expect(await result).toBe(192_400);
    expect(held.sources).toEqual(['file:///docs/music/a.mp3']);
    expectLetGo();
  });

  it('ignores a status that has no length yet, and waits for the next', async () => {
    const result = measureAudioDurationMs('https://example.com/a.mp3');
    fake.send({ isLoaded: false, duration: 0 });
    fake.send({ isLoaded: true, duration: 0 });
    fake.send({ isLoaded: true, duration: 61 });
    expect(await result).toBe(61_000);
  });

  it('reads a player that is already loaded without waiting for a status', async () => {
    Object.assign(fake.player, { isLoaded: true, duration: 30 });
    expect(await measureAudioDurationMs('file:///a.mp3')).toBe(30_000);
    expectLetGo();
  });

  it('resolves null, and lets go, when the player reports an error', async () => {
    const result = measureAudioDurationMs('file:///bad.mp3');
    fake.send({ isLoaded: false, error: 'bad data' });
    expect(await result).toBeNull();
    expectLetGo();
  });

  it('gives up after the timeout, so adding a song never hangs', async () => {
    const result = measureAudioDurationMs('https://example.com/slow.mp3');
    await vi.advanceTimersByTimeAsync(MEASURE_TIMEOUT_MS - 1);
    expect(fake.player.release).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBeNull();
    expectLetGo();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops at once, and resolves null, when the caller aborts', async () => {
    const controller = new AbortController();
    const result = measureAudioDurationMs('file:///a.mp3', controller.signal);
    controller.abort();
    expect(await result).toBeNull();
    expectLetGo();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('makes no player at all for a signal that is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await measureAudioDurationMs('file:///a.mp3', controller.signal)).toBeNull();
    expect(held.sources).toEqual([]);
  });

  it('resolves null and warns when the phone cannot make a player', async () => {
    held.isCreateFailing = true;
    expect(await measureAudioDurationMs('file:///a.mp3')).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('answers once: a status after the answer changes nothing and releases nothing again', async () => {
    const result = measureAudioDurationMs('file:///a.mp3');
    fake.send({ isLoaded: true, duration: 10 });
    await result;
    await vi.advanceTimersByTimeAsync(MEASURE_TIMEOUT_MS * 2);
    expect(fake.player.release).toHaveBeenCalledOnce();
  });
});

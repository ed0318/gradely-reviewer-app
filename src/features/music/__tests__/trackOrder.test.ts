import { describe, expect, it } from 'vitest';
import { buildPlayOrder, nextPlayableIndex, nextTrackIndex, previousPlayableIndex, previousTrackIndex } from '../trackOrder';

const IN_ORDER = [0, 1, 2, 3];

describe('nextTrackIndex', () => {
  it('goes to the next place in the order', () => {
    expect(nextTrackIndex(0, 4, 'all', IN_ORDER)).toBe(1);
    expect(nextTrackIndex(2, 4, 'off', IN_ORDER)).toBe(3);
  });

  it('follows a shuffled order, by track index', () => {
    const order = [2, 0, 3, 1];
    expect(nextTrackIndex(2, 4, 'off', order)).toBe(0);
    expect(nextTrackIndex(0, 4, 'off', order)).toBe(3);
    expect(nextTrackIndex(1, 4, 'all', order)).toBe(2);
  });

  it('repeat all wraps to the front, repeat off stops after the last', () => {
    expect(nextTrackIndex(3, 4, 'all', IN_ORDER)).toBe(0);
    expect(nextTrackIndex(3, 4, 'off', IN_ORDER)).toBeNull();
  });

  it('repeat one plays the same track again, wherever it is', () => {
    expect(nextTrackIndex(1, 4, 'one', IN_ORDER)).toBe(1);
    expect(nextTrackIndex(3, 4, 'one', IN_ORDER)).toBe(3);
  });

  it('starts at the front of the order when nothing has played', () => {
    expect(nextTrackIndex(-1, 4, 'off', [2, 0, 3, 1])).toBe(2);
  });

  it('has nothing after no tracks', () => {
    expect(nextTrackIndex(0, 0, 'all', [])).toBeNull();
  });

  it('plays a single track again with repeat all or one, and stops with repeat off', () => {
    expect(nextTrackIndex(0, 1, 'all', [0])).toBe(0);
    expect(nextTrackIndex(0, 1, 'one', [0])).toBe(0);
    expect(nextTrackIndex(0, 1, 'off', [0])).toBeNull();
  });
});

describe('previousTrackIndex', () => {
  it('goes back and wraps from the front to the last', () => {
    expect(previousTrackIndex(2, 4, IN_ORDER)).toBe(1);
    expect(previousTrackIndex(0, 4, IN_ORDER)).toBe(3);
    expect(previousTrackIndex(2, 4, [2, 0, 3, 1])).toBe(1);
  });
});

describe('buildPlayOrder', () => {
  it('is the list order with Shuffle off', () => {
    expect(buildPlayOrder(4, false, () => 0.3)).toEqual([0, 1, 2, 3]);
  });

  it('is a shuffle that holds every track once', () => {
    const order = buildPlayOrder(6, true, () => 0.5);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('changes with the random numbers', () => {
    const low = buildPlayOrder(5, true, () => 0);
    const high = buildPlayOrder(5, true, () => 0.99);
    expect(low).not.toEqual(high);
  });

  it('keeps the playing track at the front of a shuffle', () => {
    for (const random of [() => 0, () => 0.5, () => 0.99]) {
      expect(buildPlayOrder(5, true, random, 3)[0]).toBe(3);
    }
  });

  it('is empty for no tracks', () => {
    expect(buildPlayOrder(0, true, Math.random)).toEqual([]);
  });
});

describe('stepping over tracks that cannot play', () => {
  it('skips a failed track', () => {
    expect(nextPlayableIndex(0, 4, 'all', IN_ORDER, (index) => index === 1)).toBe(2);
    expect(previousPlayableIndex(2, 4, IN_ORDER, (index) => index === 1)).toBe(0);
  });

  it('stops with repeat off when only failed tracks are left', () => {
    expect(nextPlayableIndex(1, 4, 'off', IN_ORDER, (index) => index >= 2)).toBeNull();
  });

  it('is null when every track is skipped, however it repeats', () => {
    for (const repeat of ['off', 'all', 'one'] as const) expect(nextPlayableIndex(0, 3, repeat, [0, 1, 2], () => true)).toBeNull();
    expect(previousPlayableIndex(0, 3, [0, 1, 2], () => true)).toBeNull();
  });

  it('never repeats a track that cannot play: repeat one moves on', () => {
    expect(nextPlayableIndex(1, 4, 'one', IN_ORDER, (index) => index === 1)).toBe(2);
  });

  it('repeats a track that can play', () => {
    expect(nextPlayableIndex(1, 4, 'one', IN_ORDER, (index) => index === 2)).toBe(1);
  });
});

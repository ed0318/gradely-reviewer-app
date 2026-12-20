import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicTrack } from '@/features/preferences/preferenceTypes';

/** Settings › Music reads the lengths of songs saved without one: one at a time, only while in front, and never a link. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const held = vi.hoisted(() => ({
  measures: [] as Array<{ source: string; signal?: AbortSignal; resolve: (value: number | null) => void; done?: boolean }>,
  saved: [] as Array<[string, number]>,
  isSaveFailing: false,
}));
vi.mock('../measureAudioDuration', () => ({
  measureAudioDurationMs: (source: string, signal?: AbortSignal) =>
    new Promise<number | null>((resolve) => {
      held.measures.push({ source, signal, resolve });
      signal?.addEventListener('abort', () => resolve(null), { once: true });
    }),
}));
vi.mock('../musicActions', () => ({
  saveTrackDuration: async (trackId: string, durationMs: number) => {
    if (held.isSaveFailing) throw new Error('disk full');
    held.saved.push([trackId, durationMs]);
  },
}));
vi.mock('../musicFiles', () => ({ resolveMusicFileUri: (source: string) => `file:///docs/${source}` }));

const { renderHook, cleanupHooks, settle } = await import('@/testing/hookHarness');
const { useMeasureMissingDurations } = await import('../hooks/useMeasureMissingDurations');

const song = (id: string, durationMs?: number): MusicTrack => ({ id, kind: 'file', title: id, source: `music/${id}.mp3`, isOn: true, addedAt: 0, ...(durationMs !== undefined ? { durationMs } : {}) });
const link = (id: string): MusicTrack => ({ id, kind: 'link', title: id, source: `https://example.com/${id}.mp3`, isOn: true, addedAt: 0 });

function open(initial: MusicTrack[], initialReady = true) {
  let tracks = initial;
  let isReady = initialReady;
  const rendered = renderHook(() => useMeasureMissingDurations(tracks, isReady));
  return {
    rendered,
    set(next: { tracks?: MusicTrack[]; isReady?: boolean }) {
      tracks = next.tracks ?? tracks;
      isReady = next.isReady ?? isReady;
      rendered.rerender();
    },
  };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  held.measures = [];
  held.saved = [];
  held.isSaveFailing = false;
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  warn.mockRestore();
});

describe('measuring songs without a length', () => {
  it('reads one at a time, in list order, saving each before the next', async () => {
    open([song('a'), song('b')]);
    await settle();
    expect(held.measures.map((measure) => measure.source)).toEqual(['file:///docs/music/a.mp3']);
    held.measures[0].resolve(192_000);
    await settle();
    expect(held.saved).toEqual([['a', 192_000]]);
  });

  it('goes on to the next song when one cannot be measured, and does not try that one again', async () => {
    const screen = open([song('a'), song('b')]);
    await settle();
    held.measures[0].resolve(null);
    await settle();
    expect(held.measures.map((measure) => measure.source)).toEqual(['file:///docs/music/a.mp3', 'file:///docs/music/b.mp3']);
    held.measures[1].resolve(61_000);
    await settle();
    screen.set({ tracks: [song('a'), song('b', 61_000)] });
    await settle();
    expect(held.saved).toEqual([['b', 61_000]]);
    expect(held.measures).toHaveLength(2);
  });

  it('measures the next song after a length is saved and the list changes, though that change cut the first try short', async () => {
    const screen = open([song('a'), song('b')]);
    await settle();
    held.measures[0].resolve(10_000);
    await settle();
    // The loop has gone on to b; the saved length then changes the list, which starts the work over.
    screen.set({ tracks: [song('a', 10_000), song('b')] });
    await settle();
    expect(held.measures.map((measure) => measure.source)).toEqual(['file:///docs/music/a.mp3', 'file:///docs/music/b.mp3', 'file:///docs/music/b.mp3']);
    expect(held.measures[1].signal?.aborted).toBe(true);
    held.measures[2].resolve(61_000);
    await settle();
    expect(held.saved).toEqual([['a', 10_000], ['b', 61_000]]);
  });

  it('measures and saves every song of a list, each saved length restarting the work', async () => {
    const lengths: Record<string, number> = { a: 1_000, b: 2_000, c: 3_000, d: 4_000 };
    let tracks = ['a', 'b', 'c', 'd'].map((id) => song(id));
    const screen = open(tracks);
    for (let step = 0; step < 8 && held.saved.length < 4; step += 1) {
      await settle();
      const live = held.measures.filter((measure) => !measure.signal?.aborted && !measure.done);
      const measure = live.at(-1);
      if (!measure) break;
      measure.done = true;
      const id = measure.source.split('/').at(-1)?.replace('.mp3', '') ?? '';
      measure.resolve(lengths[id]);
      await settle();
      tracks = tracks.map((track) => (track.id === id ? song(id, lengths[id]) : track));
      screen.set({ tracks });
    }
    await settle();
    expect(held.saved.map(([id]) => id).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('skips songs that have a length, and never measures a link', async () => {
    open([song('a', 5_000), link('l')]);
    await settle();
    expect(held.measures).toEqual([]);
  });

  it('waits for the preferences to be read', async () => {
    const screen = open([song('a')], false);
    await settle();
    expect(held.measures).toEqual([]);
    screen.set({ isReady: true });
    await settle();
    expect(held.measures).toHaveLength(1);
  });

  it('warns and goes on when a length cannot be saved', async () => {
    held.isSaveFailing = true;
    open([song('a')]);
    await settle();
    held.measures[0].resolve(1_000);
    await settle();
    expect(warn).toHaveBeenCalled();
  });
});

describe('leaving', () => {
  it('stops the measuring when another screen covers this one, and saves nothing', async () => {
    const screen = open([song('a'), song('b')]);
    await settle();
    screen.rendered.blur();
    expect(held.measures[0].signal?.aborted).toBe(true);
    held.measures[0].resolve(192_000);
    await settle();
    expect(held.saved).toEqual([]);
    expect(held.measures).toHaveLength(1);
  });

  it('starts again when the screen is back in front, retrying the song that was cut short but not the one already tried', async () => {
    const screen = open([song('a'), song('b')]);
    await settle();
    held.measures[0].resolve(null);
    await settle();
    // a ended without a length (tried); b is in flight when the screen is covered.
    screen.rendered.blur();
    await settle();
    screen.rendered.focus();
    await settle();
    expect(held.measures.map((measure) => measure.source)).toEqual(['file:///docs/music/a.mp3', 'file:///docs/music/b.mp3', 'file:///docs/music/b.mp3']);
  });

  it('retries the song that was cut short on the next run', async () => {
    const screen = open([song('a'), song('b')]);
    await settle();
    screen.rendered.blur();
    await settle();
    screen.rendered.focus();
    await settle();
    expect(held.measures.map((measure) => measure.source)).toEqual(['file:///docs/music/a.mp3', 'file:///docs/music/a.mp3']);
  });

  it('stops on unmount, sets no state, and saves nothing after it', async () => {
    const screen = open([song('a')]);
    await settle();
    screen.rendered.unmount();
    expect(held.measures[0].signal?.aborted).toBe(true);
    held.measures[0].resolve(192_000);
    await settle();
    expect(held.saved).toEqual([]);
    expect(screen.rendered.setsAfterUnmount).toBe(0);
  });
});

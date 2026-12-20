import { vi } from 'vitest';

/** Test-only: a stand-in for an expo-audio player that tests can push status updates into. */
export type FakeStatus = { playing: boolean; isLoaded: boolean; didJustFinish: boolean; error: string | null; duration: number };

export function createFakeAudioPlayer() {
  let listener: ((status: FakeStatus) => void) | null = null;
  const removeListener = vi.fn(() => {
    listener = null;
  });
  const player = {
    volume: 1,
    playing: false,
    /** The player's own live state, which a late status event can disagree with. */
    isLoaded: true,
    play: vi.fn(() => {
      player.playing = true;
    }),
    pause: vi.fn(() => {
      player.playing = false;
    }),
    replace: vi.fn(),
    /** As in expo-audio: only takes the player off the module's list. The sound goes on. */
    remove: vi.fn(),
    /** As in expo-audio: lets the native player go. Any later call on the object throws. */
    release: vi.fn(() => {
      player.playing = false;
    }),
    addListener: vi.fn((_event: string, next: (status: FakeStatus) => void) => {
      listener = next;
      return { remove: removeListener };
    }),
  };
  const send = (status: Partial<FakeStatus>) => listener?.({ playing: player.playing, isLoaded: true, didJustFinish: false, error: null, duration: 0, ...status });
  return { player, send, removeListener, hasListener: () => listener !== null };
}

import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';

/** The usual longest wait for a track to say how long it is: past it the length stays unknown and the caller goes on. */
export const MEASURE_TIMEOUT_MS = 4_000;

/**
 * How long a track is, in ms, read once from a throw-away expo-audio player that never plays (so it takes no audio
 * focus and makes no sound) and is released before this resolves. Resolves null when the file cannot be loaded, does
 * not load within `timeoutMs`, or `signal` aborts. Never rejects. `source` is a file URI or an https URL.
 */
export function measureAudioDurationMs(source: string, signal?: AbortSignal, timeoutMs: number = MEASURE_TIMEOUT_MS): Promise<number | null> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(null);
    let player: AudioPlayer | null = null;
    let subscription: { remove: () => void } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isDone = false;

    const finish = (durationMs: number | null) => {
      if (isDone) return;
      isDone = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      for (const [what, work] of [
        ['listener', () => subscription?.remove()],
        ['remove', () => player?.remove()],
        ['release', () => player?.release()],
      ] as const) {
        try {
          work();
        } catch (error) {
          console.warn(`[reviewer] duration player ${what} failed`, error);
        }
      }
      resolve(durationMs);
    };
    const onAbort = () => finish(null);
    const toMs = (seconds: number): number | null => (Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : null);

    try {
      player = createAudioPlayer(source, { updateInterval: 100 });
      subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        if (status.error) return finish(null);
        const durationMs = status.isLoaded ? toMs(status.duration) : null;
        if (durationMs !== null) finish(durationMs);
      });
      // A local file can already be loaded before the first status arrives.
      const readyMs = player.isLoaded ? toMs(player.duration) : null;
      if (readyMs !== null) finish(readyMs);
    } catch (error) {
      console.warn('[reviewer] duration not measured', error);
      finish(null);
    }
    if (isDone) return;
    timer = setTimeout(() => finish(null), timeoutMs);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

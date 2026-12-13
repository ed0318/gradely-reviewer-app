import { useEffect } from 'react';
import { monotonicNow } from '@/lib/serverClock';

/** How long Show me waits for the control it wants before the card comes back with its note (D17). */
export const FIND_TIMEOUT_MS = 2000;

const TICK_MS = 250;
/** A tick later than this was held up by a busy phone, not by the control being missing. */
const MAX_COUNTED_TICK_MS = TICK_MS * 1.5;

/**
 * Calls `onTimeout` when `isWaiting` has been true for `FIND_TIMEOUT_MS` of running time. Starts again when
 * `restartKey` changes: a new link, or the screen in front laying out. Time the phone was too busy to tick
 * (a tab's first mount blocking the JS thread) is not counted, so a screen that mounts slowly is not blamed
 * for it and the timer cannot fire ahead of the layout that was already on its way.
 */
export function useFindTimeout(isWaiting: boolean, restartKey: string, onTimeout: () => void): void {
  useEffect(() => {
    if (!isWaiting) return;
    let counted = 0;
    let lastTickAt = monotonicNow();
    const timer = setInterval(() => {
      const now = monotonicNow();
      counted += Math.min(now - lastTickAt, MAX_COUNTED_TICK_MS);
      lastTickAt = now;
      if (counted < FIND_TIMEOUT_MS) return;
      clearInterval(timer);
      onTimeout();
    }, TICK_MS);
    return () => clearInterval(timer);
    // `onTimeout` is a store dispatch that never changes meaning; the key is what restarts the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWaiting, restartKey]);
}

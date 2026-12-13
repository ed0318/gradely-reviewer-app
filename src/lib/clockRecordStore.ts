import * as SecureStore from 'expo-secure-store';
import { clockToKeep, monotonicNow, restoreClockRecord } from './serverClock';

/**
 * The clock's kept record (`serverClock.ts`: the floor, the skew, and what the
 * phone's own clock read at the last answer), in SecureStore and never in the
 * database, so a restored backup or a hand-over erase can neither carry nor
 * clear it: it is the phone's, not the account's. Three numbers.
 */

const CLOCK_KEY = 'reviewer.clock';
const SAVE_EVERY_MS = 55_000;

type Kept = { floor: number; skew: number; phoneAt: number | null };

function parseKept(raw: string): Kept | null {
  try {
    const kept: unknown = JSON.parse(raw);
    if (typeof kept !== 'object' || kept === null) return null;
    const { floor, skew, phoneAt } = kept as { floor?: unknown; skew?: unknown; phoneAt?: unknown };
    if (typeof floor !== 'number' || typeof skew !== 'number') return null;
    return { floor, skew, phoneAt: typeof phoneAt === 'number' ? phoneAt : null };
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;

/** Reads the kept time back into the clock. Once per launch; the session read waits on it. Never throws. */
export function loadClockFloor(): Promise<void> {
  loading ??= SecureStore.getItemAsync(CLOCK_KEY)
    .then((raw) => {
      const kept = raw ? parseKept(raw) : null;
      if (kept) restoreClockRecord(kept);
    })
    .catch((error: unknown) => console.warn('[reviewer] could not read the kept time', error));
  return loading;
}

let lastSavedAt = -Infinity;

/**
 * Writes the record, at most once every 55 seconds unless `force`. Waits for the
 * saved time to be read first, or a clock set back would overwrite it. Never throws.
 */
export async function keepTime(force: boolean): Promise<void> {
  const at = monotonicNow();
  if (!force && at - lastSavedAt < SAVE_EVERY_MS) return;
  lastSavedAt = at;
  await loadClockFloor();
  const keep = clockToKeep();
  if (!keep) return;
  await SecureStore.setItemAsync(CLOCK_KEY, JSON.stringify(keep)).catch((error: unknown) => console.warn('[reviewer] could not keep the time', error));
}

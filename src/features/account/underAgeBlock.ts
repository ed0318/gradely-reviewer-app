import * as SecureStore from 'expo-secure-store';
import { msSinceServerAnswered, serverNow } from '@/lib/serverClock';

/**
 * "Not old enough", remembered on this phone for 24 hours (Ed, 16 Dec). While it lasts, Create account, Google and
 * Apple show the refusal without asking for the age again.
 *
 * What is kept is one number: when the refusal happened, by the app's clock (the server's, `serverNow()`). No birth
 * date, no month, no year. It is in SecureStore, the phone's own, and is not in the database or the account: a
 * sign-out, a hand-over erase or a restored backup neither clears nor carries it. After 24 hours it is gone.
 *
 * Read once, synchronously (the age dialog opens on a tap and must not wait), then held in memory.
 */

const REFUSAL_KEY = 'reviewer.underAgeRefusal';

export const UNDER_AGE_REFUSAL_MS = 24 * 60 * 60 * 1000;

/** The time written, or null when the value is not one this version wrote. */
export function parseRefusalStamp(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { refusedAt } = value as { refusedAt?: unknown };
    return typeof refusedAt === 'number' && Number.isFinite(refusedAt) && refusedAt > 0 ? refusedAt : null;
  } catch {
    return null;
  }
}

/** True while the refusal is less than 24 hours old. A stamp from the future is read as "now": see `loadStamp`. */
export function isRefusalActive(stamp: number | null, nowMs: number): boolean {
  return stamp !== null && nowMs - stamp < UNDER_AGE_REFUSAL_MS;
}

let isLoaded = false;
let cachedStamp: number | null = null;

function forgetStored(): void {
  SecureStore.deleteItemAsync(REFUSAL_KEY).catch((error: unknown) => console.warn('[reviewer] could not clear the under-age refusal', error));
}

function keepStored(stamp: number): void {
  SecureStore.setItemAsync(REFUSAL_KEY, JSON.stringify({ refusedAt: stamp })).catch((error: unknown) =>
    // The refusal still holds for this run; only a restart forgets it.
    console.warn('[reviewer] could not keep the under-age refusal', error),
  );
}

/**
 * True once an answer from the API has set the clock in this launch. Until then `serverNow()` follows the phone's own
 * clock forward, so a phone date moved ahead must not be able to delete or rewrite what is kept: expiry and the
 * future-stamp clamp then change memory only, and the next refusal overwrites the key.
 */
const isClockTrusted = (): boolean => Number.isFinite(msSinceServerAnswered());

function loadStamp(nowMs: number): number | null {
  if (isLoaded) return cachedStamp;
  isLoaded = true;
  let raw: string | null = null;
  try {
    raw = SecureStore.getItem(REFUSAL_KEY);
  } catch (error) {
    console.warn('[reviewer] could not read the under-age refusal', error);
  }
  const stored = parseRefusalStamp(raw);
  if (raw !== null && stored === null) forgetStored();
  // A time ahead of the clock (the phone was far off when it was written, or the value was edited) counts from now, so
  // it can never hold longer than 24 hours.
  cachedStamp = stored === null ? null : Math.min(stored, nowMs);
  if (cachedStamp !== null && cachedStamp !== stored && isClockTrusted()) keepStored(cachedStamp);
  return cachedStamp;
}

/** When the refusal that still holds happened, or null. An old one is dropped here from memory, and from the phone once the server's clock is known. */
export function activeRefusalStamp(nowMs: number): number | null {
  const stamp = loadStamp(nowMs);
  if (stamp === null || isRefusalActive(stamp, nowMs)) return stamp;
  cachedStamp = null;
  if (isClockTrusted()) forgetStored();
  return null;
}

export const isUnderAgeBlocked = (nowMs: number = serverNow()): boolean => activeRefusalStamp(nowMs) !== null;

/** Remembers a refusal made now, in memory first and then on the phone. Returns its time. */
export function blockUnderAge(nowMs: number): number {
  isLoaded = true;
  cachedStamp = nowMs;
  keepStored(nowMs);
  return nowMs;
}

/** Forgets what was read, as at a fresh launch. For tests. */
export function clearUnderAgeBlock(): void {
  isLoaded = false;
  cachedStamp = null;
}

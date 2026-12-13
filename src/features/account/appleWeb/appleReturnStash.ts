import { APPLE_RETURN_URL } from './appleWebReturn';
import { monotonicNow } from '@/lib/serverClock';

/**
 * A link back from Apple's page that arrived while no sign-in was there to
 * take it: the app had been killed (cold start), or Android reported the
 * browser closing a moment before it reported the link.
 *
 * Held in memory only. The link carries a handoff that is useless without the
 * verifier in the keystore, so nothing here needs protecting beyond its age,
 * which is counted on the monotonic clock: a date changed on the phone neither
 * ages the link nor keeps it alive.
 */
const MAX_AGE_MS = 10 * 60 * 1000;

let stashed: { url: string; at: number } | null = null;

export function stashAppleReturn(url: string, now: number = monotonicNow()): void {
  if (url.startsWith(APPLE_RETURN_URL)) stashed = { url, at: now };
}

/** Takes the stashed link, once. Null when there is none or it is too old to be this attempt. */
export function takeAppleReturn(now: number = monotonicNow()): string | null {
  const found = stashed;
  stashed = null;
  if (!found || now - found.at > MAX_AGE_MS || now < found.at) return null;
  return found.url;
}

/** Whether a link is waiting, without taking it. */
export function hasAppleReturn(now: number = monotonicNow()): boolean {
  return stashed !== null && now >= stashed.at && now - stashed.at <= MAX_AGE_MS;
}

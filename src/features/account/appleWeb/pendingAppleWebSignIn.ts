import * as SecureStore from 'expo-secure-store';
import { serverNow } from '@/lib/serverClock';

/**
 * The sign-in that is waiting on Apple's page.
 *
 * Written before the browser opens, because on a low-memory Android phone the
 * app can be killed while the teacher is on Apple's page. The link back then
 * starts a fresh process, and this record is all that process knows about the
 * sign-in it has to finish. SecureStore, not AsyncStorage: the verifier is the
 * secret that makes the handoff redeemable.
 */
export type PendingAppleWebSignIn = {
  /** The server's state for this attempt; the link back must carry the same one. */
  state: string;
  codeVerifier: string;
  /** What the handoff is for: a sign-in from the login screen, or a link from Settings. */
  mode: 'sign_in' | 'link';
  /** Milliseconds since the epoch, by the app's clock (the server's, `serverNow()`), not the phone's. */
  createdAt: number;
  /** The person ticked "I'm 16 or older" before going to Apple, so a return in a new process does not ask again. Absent when not. */
  ageConfirmed?: true;
};

export type PendingMode = PendingAppleWebSignIn['mode'];

const KEY = 'gradely-reviewer.appleWebSignIn';

/** The server ends the attempt after the same ten minutes. */
export const PENDING_LIFETIME_MS = 10 * 60 * 1000;

/** Fresh = made within the last ten minutes by the app's clock (the server's). A record from "the future" is not trusted. */
export function isPendingFresh(pending: PendingAppleWebSignIn, now: number): boolean {
  const age = now - pending.createdAt;
  return age >= 0 && age <= PENDING_LIFETIME_MS;
}

/** What was stored, or null when it is not a record this version wrote. */
export function parsePending(raw: string | null): PendingAppleWebSignIn | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { state, codeVerifier, mode, createdAt, ageConfirmed } = value as Record<string, unknown>;
    if (typeof state !== 'string' || typeof codeVerifier !== 'string') return null;
    if (mode !== 'sign_in' && mode !== 'link') return null;
    if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return null;
    return { state, codeVerifier, mode, createdAt, ...(ageConfirmed === true ? { ageConfirmed: true as const } : {}) };
  } catch {
    return null;
  }
}

/**
 * The record held in memory too, so that the app's own return and a cold-start
 * return cannot both redeem it: whoever takes it first leaves nothing behind.
 * `undefined` = not read from the keystore yet.
 */
let held: PendingAppleWebSignIn | null | undefined;

export async function savePending(pending: PendingAppleWebSignIn): Promise<void> {
  held = pending;
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(pending));
  } catch (err) {
    // The sign-in can still finish in this run; only a killed process loses it.
    console.warn('[reviewer] could not keep the Apple sign-in record', err);
  }
}

async function deleteStored(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch (err) {
    console.warn('[reviewer] could not clear the Apple sign-in record', err);
  }
}

/**
 * What kind of attempt is waiting, without taking it. A record past its ten
 * minutes is not waiting. Read synchronously, so
 * the router can pick the screen a cold start opens on before anything renders.
 */
export function pendingAppleMode(): PendingMode | null {
  try {
    const record = held !== undefined ? held : parsePending(SecureStore.getItem(KEY));
    // Past its ten minutes the server has ended that attempt too, so nothing is
    // waiting. The record itself is left for `takePending`: a link that still
    // comes back for it is answered "took too long" (AC10), then it is spent.
    if (record && !isPendingFresh(record, serverNow())) return null;
    return record?.mode ?? null;
  } catch {
    return null;
  }
}

/**
 * Returns the record and removes it, once. A second caller gets null.
 *
 * An old record is still returned and still spent: `decideAppleReturn` refuses
 * it as expired, so a link that comes back late is worded, never redeemed.
 *
 * With `mode`, only an attempt of that kind is taken: the login screen never
 * spends a link that Settings is waiting for, nor the other way round.
 */
export async function takePending(mode?: PendingMode): Promise<PendingAppleWebSignIn | null> {
  if (held === undefined) {
    try {
      held = parsePending(await SecureStore.getItemAsync(KEY));
    } catch {
      held = null;
    }
  }
  if (mode && held && held.mode !== mode) return null;
  const taken = held ?? null;
  held = null;
  await deleteStored();
  return taken;
}

/** Forgets the record without reading it. */
export async function clearPending(): Promise<void> {
  held = null;
  await deleteStored();
}

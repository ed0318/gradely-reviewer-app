import { redeemAppleWebHandoff, startAppleWebSignIn, type AccountUser } from '@/api/auth';
import { hasApiErrorCode } from '@/api/errors';
import { finishSignIn, type SignInResult } from '../actions';
import { APPLE_WEB_MESSAGES, appleWebMessageForError } from './appleWebErrors';
import { finishAppleWebRun, runAppleWeb, type AppleWebFlow, type AppleWebOutcome } from './appleWebRun';
import { monotonicNow } from '@/lib/serverClock';

/** How a trip through Apple's page ended, as the sign-in screen shows it. */
export type AppleWebResult =
  | { kind: 'signedIn'; signIn: SignInResult }
  | { kind: 'failed'; message: string }
  | { kind: 'cancelled' }
  /** A first sign-in with no age confirmation: nothing was created. Ask, then `confirmAppleWebAge`. */
  | { kind: 'ageConfirmationRequired' };

const CANCELLED: AppleWebResult = { kind: 'cancelled' };

/** The server keeps the handoff unspent for this long after refusing for the missing age confirmation. */
export const HELD_HANDOFF_LIFETIME_MS = 5 * 60 * 1000;

type HeldHandoff = { state: string; handoff: string; codeVerifier: string; heldAt: number };
/** In memory only: the handoff is a one-time secret, and a killed app simply goes through Apple's page again. */
let heldHandoff: HeldHandoff | null = null;

/** Forgets a held handoff (the person said Cancel). */
export function dropHeldAppleHandoff(): void {
  heldHandoff = null;
}

/**
 * Sign-in from the sign-in screen: the handoff is traded for a session. `ageConfirmed` goes with it only when true,
 * and is kept with the waiting record. When the server refuses for the missing confirmation the handoff is still
 * good for a few minutes, so it is held here and sent again once the person says they are 16 or older.
 */
function signInFlow(ageConfirmed: boolean): AppleWebFlow<AccountUser> {
  return {
    mode: 'sign_in',
    ageConfirmed,
    start: startAppleWebSignIn,
    redeem: async (body) => {
      try {
        return await redeemAppleWebHandoff(body);
      } catch (error) {
        if (hasApiErrorCode(error, 'age_confirmation_required')) {
          heldHandoff = { state: body.state, handoff: body.handoff, codeVerifier: body.codeVerifier, heldAt: monotonicNow() };
        }
        throw error;
      }
    },
  };
}

function failed(error: unknown): AppleWebResult {
  // The status and the code say what happened; nothing from the answer is logged.
  const status = typeof error === 'object' && error !== null && 'status' in error ? String((error as { status: unknown }).status) : 'n/a';
  console.warn(`[reviewer] apple web sign-in failed (${status})`);
  return { kind: 'failed', message: appleWebMessageForError(error) };
}

/** `ignored` has no answer: null. */
async function resultOf(outcome: AppleWebOutcome<AccountUser>): Promise<AppleWebResult | null> {
  switch (outcome.kind) {
    case 'redeemed':
      return { kind: 'signedIn', signIn: await finishSignIn(outcome.value) };
    case 'silent':
      return CANCELLED;
    case 'ignored':
      return null;
    case 'expired':
    case 'failed':
      return { kind: 'failed', message: APPLE_WEB_MESSAGES[outcome.kind] };
    case 'threw':
      return hasApiErrorCode(outcome.err, 'age_confirmation_required') ? { kind: 'ageConfirmationRequired' } : failed(outcome.err);
  }
}

/** Android's "Continue with Apple": Apple's own page in the browser, then back with a session. */
export async function signInWithAppleOnWeb(signal: AbortSignal, ageConfirmed = false): Promise<AppleWebResult> {
  dropHeldAppleHandoff();
  return (await resultOf(await runAppleWeb(signInFlow(ageConfirmed), signal))) ?? CANCELLED;
}

/**
 * "I am 16 or older" after the server refused a first sign-in: the held handoff is sent again with the confirmation, so
 * the person is not taken through Apple's page twice. If it is gone, too old or refused, a fresh Apple page follows.
 */
export async function confirmAppleWebAge(signal: AbortSignal): Promise<AppleWebResult> {
  const held = heldHandoff;
  heldHandoff = null;
  if (held && monotonicNow() - held.heldAt <= HELD_HANDOFF_LIFETIME_MS) {
    try {
      return { kind: 'signedIn', signIn: await finishSignIn(await redeemAppleWebHandoff({ state: held.state, handoff: held.handoff, codeVerifier: held.codeVerifier, ageConfirmed: true })) };
    } catch (error) {
      console.warn(`[reviewer] the held apple handoff was not accepted (${typeof error === 'object' && error !== null && 'status' in error ? String((error as { status: unknown }).status) : 'n/a'})`);
    }
  }
  return signInWithAppleOnWeb(signal, true);
}

/**
 * Finishes a sign-in from the link back. Null when the link is not ours or nothing is waiting for it.
 * The waiting record is spent either way. A box ticked before going to Apple travels with that record.
 */
export async function finishAppleWebReturn(url: string, signal: AbortSignal): Promise<AppleWebResult | null> {
  return resultOf(await finishAppleWebRun(signInFlow(false), url, signal));
}

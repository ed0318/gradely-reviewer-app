import { redeemAppleWebHandoff, startAppleWebSignIn, type AccountUser, type DeclaredAge } from '@/api/auth';
import { hasApiErrorCode, isOfflineError } from '@/api/errors';
import { finishSignIn, type SignInResult } from '../actions';
import { APPLE_WEB_MESSAGES, appleWebMessageForError } from './appleWebErrors';
import { finishAppleWebRun, runAppleWeb, type AppleWebFlow, type AppleWebOutcome } from './appleWebRun';
import { monotonicNow } from '@/lib/serverClock';

/** How a trip through Apple's page ended, as the sign-in screen shows it. */
export type AppleWebResult =
  | { kind: 'signedIn'; signIn: SignInResult }
  | { kind: 'failed'; message: string }
  | { kind: 'cancelled' }
  /** A first sign-in with no age given: nothing was created. Ask, then `confirmAppleWebAge`. */
  | { kind: 'ageConfirmationRequired' }
  /** The age was given and the server refused it. The handoff is still held, so the dialog can ask again. */
  | { kind: 'ageRefused'; code: AgeRefusalCode }
  /** The held handoff could not be sent for lack of a connection; it is still held. */
  | { kind: 'offline' };

type AgeRefusalCode = 'age_too_young' | 'guardian_agreement_required';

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

function ageRefusalCodeOf(error: unknown): AgeRefusalCode | null {
  if (hasApiErrorCode(error, 'age_too_young')) return 'age_too_young';
  if (hasApiErrorCode(error, 'guardian_agreement_required')) return 'guardian_agreement_required';
  return null;
}

/**
 * Sign-in from the sign-in screen: the handoff is traded for a session. `declaredAge` goes with it once the person
 * has given it, and only in memory: nothing about the age is written to the keystore. When the server refuses for the
 * missing or refused age it leaves the handoff unspent for a few minutes, so it is held here and sent again once the
 * person has answered the dialog.
 */
function signInFlow(declaredAge?: DeclaredAge): AppleWebFlow<AccountUser> {
  return {
    mode: 'sign_in',
    start: startAppleWebSignIn,
    redeem: async (body) => {
      try {
        return await redeemAppleWebHandoff({ ...body, declaredAge });
      } catch (error) {
        if (hasApiErrorCode(error, 'age_confirmation_required') || ageRefusalCodeOf(error)) {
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
    case 'threw': {
      if (hasApiErrorCode(outcome.err, 'age_confirmation_required')) return { kind: 'ageConfirmationRequired' };
      const refusal = ageRefusalCodeOf(outcome.err);
      return refusal ? { kind: 'ageRefused', code: refusal } : failed(outcome.err);
    }
  }
}

/** Android's "Continue with Apple": Apple's own page in the browser, then back with a session. */
export async function signInWithAppleOnWeb(signal: AbortSignal, declaredAge?: DeclaredAge): Promise<AppleWebResult> {
  dropHeldAppleHandoff();
  return (await resultOf(await runAppleWeb(signInFlow(declaredAge), signal))) ?? CANCELLED;
}

/**
 * "Continue" on the age dialog after the server asked for the age: the held handoff is sent again with it, so the
 * person is not taken through Apple's page twice. If the server refuses the age, or there is no connection, the handoff
 * stays held for the next try. If it is gone, too old or refused for another reason, a fresh Apple page follows.
 */
export async function confirmAppleWebAge(signal: AbortSignal, declaredAge: DeclaredAge): Promise<AppleWebResult> {
  const held = heldHandoff;
  heldHandoff = null;
  if (held && monotonicNow() - held.heldAt <= HELD_HANDOFF_LIFETIME_MS) {
    try {
      return { kind: 'signedIn', signIn: await finishSignIn(await redeemAppleWebHandoff({ state: held.state, handoff: held.handoff, codeVerifier: held.codeVerifier, declaredAge })) };
    } catch (error) {
      const refusal = ageRefusalCodeOf(error);
      if (refusal) {
        heldHandoff = held;
        return { kind: 'ageRefused', code: refusal };
      }
      if (isOfflineError(error) && error.reason === 'unreachable') {
        heldHandoff = held;
        return { kind: 'offline' };
      }
      console.warn(`[reviewer] the held apple handoff was not accepted (${typeof error === 'object' && error !== null && 'status' in error ? String((error as { status: unknown }).status) : 'n/a'})`);
    }
  }
  return signInWithAppleOnWeb(signal, declaredAge);
}

/**
 * Finishes a sign-in from the link back. Null when the link is not ours or nothing is waiting for it.
 * The waiting record is spent either way. A cold start has no age in memory, so a first sign-in asks for it again.
 */
export async function finishAppleWebReturn(url: string, signal: AbortSignal): Promise<AppleWebResult | null> {
  return resultOf(await finishAppleWebRun(signInFlow(), url, signal));
}

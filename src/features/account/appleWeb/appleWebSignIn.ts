import { redeemAppleWebHandoff, startAppleWebSignIn, type AccountUser } from '@/api/auth';
import { finishSignIn, type SignInResult } from '../actions';
import { APPLE_WEB_MESSAGES, appleWebMessageForError } from './appleWebErrors';
import { finishAppleWebRun, runAppleWeb, type AppleWebFlow, type AppleWebOutcome } from './appleWebRun';

/** How a trip through Apple's page ended, as the sign-in screen shows it. */
export type AppleWebResult = { kind: 'signedIn'; signIn: SignInResult } | { kind: 'failed'; message: string } | { kind: 'cancelled' };

const CANCELLED: AppleWebResult = { kind: 'cancelled' };

/** Sign-in from the sign-in screen: the handoff is traded for a session, which a first sign-in makes an account for. */
const signInFlow: AppleWebFlow<AccountUser> = {
  mode: 'sign_in',
  start: startAppleWebSignIn,
  redeem: redeemAppleWebHandoff,
};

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
      return failed(outcome.err);
  }
}

/** Android's "Continue with Apple": Apple's own page in the browser, then back with a session. */
export async function signInWithAppleOnWeb(signal: AbortSignal): Promise<AppleWebResult> {
  return (await resultOf(await runAppleWeb(signInFlow, signal))) ?? CANCELLED;
}

/**
 * Finishes a sign-in from the link back. Null when the link is not ours or nothing is waiting for it.
 * The waiting record is spent either way.
 */
export async function finishAppleWebReturn(url: string, signal: AbortSignal): Promise<AppleWebResult | null> {
  return resultOf(await finishAppleWebRun(signInFlow, url, signal));
}

import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import type { AppleWebStart } from '@/api/auth';
import { stashAppleReturn, takeAppleReturn } from './appleReturnStash';
import { codeChallengeFor, newCodeVerifier } from './appleWebPkce';
import {
  APPLE_RETURN_URL,
  decideAppleReturn,
  isAppleAuthorizeUrl,
  isServerToken,
  parseAppleReturn,
} from './appleWebReturn';
import { PENDING_LIFETIME_MS, clearPending, savePending, takePending, type PendingMode } from './pendingAppleWebSignIn';
import { serverNow } from '@/lib/serverClock';

/**
 * How long Android gets to report the link back after it reports the browser
 * closing. The two arrive in either order; this is the wait for the slower one.
 */
const LINK_GRACE_MS = 400;

/**
 * One trip through Apple's page, for either purpose. The trip is the same for a
 * sign-in and a link; only the two calls to the server and what comes back from
 * the last one differ, so that is all a flow supplies.
 */
export type AppleWebFlow<R> = {
  mode: PendingMode;
  start: (codeChallenge: string, signal: AbortSignal) => Promise<AppleWebStart>;
  /** Kept with the waiting record, so a link back in a new process redeems with it too. */
  ageConfirmed?: boolean;
  redeem: (body: { state: string; handoff: string; codeVerifier: string; ageConfirmed?: boolean }, signal: AbortSignal) => Promise<R>;
};

/** How the trip ended. The caller words it; nothing here is shown to a teacher. */
export type AppleWebOutcome<R> =
  | { kind: 'redeemed'; value: R }
  /** The teacher backed out, or the link was not for this attempt. No message. */
  | { kind: 'silent' }
  /** The link is not ours, or nothing of this kind was waiting for it. */
  | { kind: 'ignored' }
  | { kind: 'expired' }
  | { kind: 'failed' }
  /** A call to the server threw; what it threw is for the caller to word. */
  | { kind: 'threw'; err: unknown };

async function linkAfterBrowserClosed(): Promise<string | null> {
  await new Promise<void>((resolve) => setTimeout(resolve, LINK_GRACE_MS));
  return takeAppleReturn();
}

/**
 * Apple's page in the browser, then back.
 *
 * The server owns the whole Apple conversation. The phone only opens the page
 * it is given, waits for the link back, and trades the one-time handoff in it
 * for the result. `signal` stops the requests; the browser itself cannot be
 * stopped from here.
 */
export async function runAppleWeb<R>(flow: AppleWebFlow<R>, signal: AbortSignal): Promise<AppleWebOutcome<R>> {
  const verifier = newCodeVerifier((count) => Crypto.getRandomBytes(count));

  let start: AppleWebStart;
  try {
    start = await flow.start(codeChallengeFor(verifier), signal);
  } catch (err) {
    return { kind: 'threw', err };
  }
  if (!isAppleAuthorizeUrl(start.authorizeUrl) || !isServerToken(start.state)) return { kind: 'failed' };

  await savePending({ state: start.state, codeVerifier: verifier, mode: flow.mode, createdAt: serverNow(), ...(flow.ageConfirmed ? { ageConfirmed: true as const } : {}) });

  let url: string | null;
  try {
    // A link from an earlier attempt that arrived late is still in the stash.
    // Nothing for this attempt can be there yet, and the wait after a close
    // would take that old link for this one's.
    takeAppleReturn();
    const result = await WebBrowser.openAuthSessionAsync(start.authorizeUrl, APPLE_RETURN_URL);
    if (result.type === 'success') {
      // The router's copy of the same link is spare now.
      takeAppleReturn();
      url = result.url;
    } else {
      // Closed, or Android said so before it delivered the link.
      url = await linkAfterBrowserClosed();
    }
  } catch (err) {
    await clearPending();
    return { kind: 'threw', err };
  }

  if (!url) {
    await clearPending();
    return { kind: 'silent' };
  }
  if (signal.aborted) {
    // The screen that asked is gone, so nobody is left to finish it. The link
    // and the waiting record are kept for the next screen that looks for them.
    stashAppleReturn(url);
    return { kind: 'silent' };
  }

  const outcome = await finishAppleWebRun(flow, url, signal);
  return outcome.kind === 'ignored' ? { kind: 'silent' } : outcome;
}

/**
 * Finishes a trip from the link back. `ignored` when the link is not ours or
 * nothing of this flow's kind is waiting for it. The waiting record is spent
 * either way.
 */
export async function finishAppleWebRun<R>(flow: AppleWebFlow<R>, url: string, signal: AbortSignal): Promise<AppleWebOutcome<R>> {
  const returned = parseAppleReturn(url);
  if (returned.kind === 'foreign') return { kind: 'ignored' };

  const decision = decideAppleReturn(returned, await takePending(flow.mode), serverNow(), PENDING_LIFETIME_MS);

  switch (decision.action) {
    case 'ignore':
      return { kind: 'ignored' };
    case 'silent':
      return { kind: 'silent' };
    case 'error':
      return { kind: decision.reason };
    case 'redeem':
      try {
        return { kind: 'redeemed', value: await flow.redeem(decision.body, signal) };
      } catch (err) {
        return { kind: 'threw', err };
      }
  }
}

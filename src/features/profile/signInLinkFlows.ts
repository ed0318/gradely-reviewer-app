import { Platform } from 'react-native';
import { fetchAppleNonce, linkSignIn, moveSignIn, type LinkProvider } from '@/api/signInLinks';
import { linkAppleOnWeb, finishWaitingAppleLink } from '@/features/account/appleWeb/appleWebLink';
import { providerErrorMessage } from '@/features/account/socialSignIn';
import { requestAppleLinkToken, requestGoogleLinkToken } from './providerLinkProof';
import { appleWebLinkOutcome, linkFailureOutcome, plainNotice, CANCELLED, type LinkOutcome } from './signInLinkOutcome';

/**
 * The three ways a provider proves itself, and the move that may follow.
 *
 * Each returns how it ended and never throws: the screen has one job, to show
 * the outcome. The provider's sheet cannot be cancelled from here, so each
 * checks `signal` once it returns and drops the answer if the screen is gone.
 */

/** A provider's own failure first (its words), then the server's. */
function failed(err: unknown, provider: LinkProvider): LinkOutcome {
  const own = providerErrorMessage(err);
  if (own) return plainNotice(own);
  console.warn(`[reviewer] ${provider} link failed`);
  return linkFailureOutcome(err, provider, 'link');
}

async function linkWithGoogle(signal: AbortSignal): Promise<LinkOutcome> {
  try {
    const token = await requestGoogleLinkToken();
    if (token === null || signal.aborted) return CANCELLED;
    const links = await linkSignIn({ provider: 'google', token }, signal);
    return { kind: 'linked', provider: 'google', links };
  } catch (err) {
    return failed(err, 'google');
  }
}

/** iPhone: Apple's sheet, with a nonce the server made for this attempt. */
async function linkWithAppleSheet(signal: AbortSignal): Promise<LinkOutcome> {
  try {
    const { nonce } = await fetchAppleNonce(signal);
    const proof = await requestAppleLinkToken(nonce);
    if (proof === null || signal.aborted) return CANCELLED;
    const links = await linkSignIn({ provider: 'apple', token: proof.idToken, authorizationCode: proof.authorizationCode }, signal);
    return { kind: 'linked', provider: 'apple', links };
  } catch (err) {
    return failed(err, 'apple');
  }
}

/** Android: Apple's own page in the browser. */
async function linkWithApplePage(signal: AbortSignal): Promise<LinkOutcome> {
  return appleWebLinkOutcome(await linkAppleOnWeb(signal));
}

export function linkProvider(provider: LinkProvider, signal: AbortSignal): Promise<LinkOutcome> {
  if (provider === 'google') return linkWithGoogle(signal);
  return Platform.OS === 'ios' ? linkWithAppleSheet(signal) : linkWithApplePage(signal);
}

export async function confirmMove(provider: LinkProvider, moveToken: string, signal: AbortSignal): Promise<LinkOutcome> {
  try {
    return { kind: 'linked', provider, links: await moveSignIn(moveToken, signal) };
  } catch (err) {
    return linkFailureOutcome(err, provider, 'move');
  }
}

/** An Apple link whose trip outlived the screen or the app, finished on the way in. Null when none is waiting. */
export async function resumeAppleLink(signal: AbortSignal): Promise<LinkOutcome | null> {
  const outcome = await finishWaitingAppleLink(signal);
  return outcome ? appleWebLinkOutcome(outcome) : null;
}

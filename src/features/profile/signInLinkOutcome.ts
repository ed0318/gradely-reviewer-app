import { ApiError, OfflineError, isRequestCancelled } from '@/api/errors';
import { readMoveOffer } from '@/api/signInMoveOffer';
import type { LinkProvider, SignInLink } from '@/api/signInLinks';
import type { AppleWebOutcome } from '@/features/account/appleWeb/appleWebRun';
import {
  LINK_COPY,
  alreadyLinkedNotice,
  moveExpiredNotice,
  proofNotice,
  takenChangedNotice,
  takenNotice,
} from './signInLinkCopy';

/** How a link, or the move after it, ended. Everything the screen does follows from one of these. */
export type LinkOutcome =
  | { kind: 'linked'; provider: LinkProvider; links: SignInLink[] }
  /** The student backed out. No message, no change. */
  | { kind: 'cancelled' }
  /** The other account is empty: ask before deleting it. */
  | { kind: 'move'; provider: LinkProvider; moveToken: string }
  /** A refusal or an error. A title makes it a dialog; without one it is a line on the screen. */
  | { kind: 'notice'; title: string | null; body: string };

export const CANCELLED: LinkOutcome = { kind: 'cancelled' };

export const plainNotice = (body: string): LinkOutcome => ({ kind: 'notice', title: null, body });
const titled = (notice: { title: string; body: string }): LinkOutcome => ({ kind: 'notice', ...notice });

/** Whether a failure was the network rather than the account. */
export function isOfflineFailure(err: unknown): boolean {
  return err instanceof OfflineError;
}

/**
 * What a refused or failed call means to the student.
 *
 * Only the code and the status choose the words, never the server's message,
 * except for an answer this build has no words for. `phase` is `move` for the
 * call that follows the student's yes: "taken" then means the other account
 * changed meanwhile, and nothing was deleted.
 */
export function linkFailureOutcome(err: unknown, provider: LinkProvider, phase: 'link' | 'move'): LinkOutcome {
  // The screen went away mid-call: nobody is left to tell.
  if (isRequestCancelled(err)) return CANCELLED;
  if (err instanceof OfflineError) return plainNotice(LINK_COPY.offlineTap);
  if (!(err instanceof ApiError)) return plainNotice(LINK_COPY.generic);

  switch (err.code) {
    case 'identity_taken': {
      const offer = phase === 'link' ? readMoveOffer(err.data, provider) : null;
      if (offer) return { kind: 'move', ...offer };
      return titled(phase === 'move' ? takenChangedNotice : takenNotice(provider));
    }
    case 'provider_already_linked':
      return titled(alreadyLinkedNotice(provider));
    case 'link_proof_invalid':
      return titled(proofNotice(provider));
    case 'move_expired':
      return titled(moveExpiredNotice);
    case 'apple_sign_in_expired':
      return plainNotice(LINK_COPY.expiredApple);
    case 'apple_web_unavailable':
      return plainNotice(LINK_COPY.unavailable);
  }

  if (err.status === 401) return plainNotice(LINK_COPY.signedOut);
  if (err.status === 403) return plainNotice(LINK_COPY.inactive);
  if (err.status === 429) return plainNotice(LINK_COPY.throttle);
  if (err.status >= 500) return plainNotice(LINK_COPY.server);
  return plainNotice(err.message || LINK_COPY.generic);
}

/** How the trip through Apple's page ended, as a link outcome. */
export function appleWebLinkOutcome(outcome: AppleWebOutcome<SignInLink[]>): LinkOutcome {
  switch (outcome.kind) {
    case 'redeemed':
      return { kind: 'linked', provider: 'apple', links: outcome.value };
    case 'silent':
    case 'ignored':
      return CANCELLED;
    case 'expired':
      return plainNotice(LINK_COPY.expiredApple);
    case 'failed':
      return titled(proofNotice('apple'));
    case 'threw':
      return linkFailureOutcome(outcome.err, 'apple', 'link');
  }
}

import { completeAppleWebLink, startAppleWebLink, type SignInLink } from '@/api/signInLinks';
import { takeAppleReturn } from './appleReturnStash';
import { finishAppleWebRun, runAppleWeb, type AppleWebFlow, type AppleWebOutcome } from './appleWebRun';
import { pendingAppleMode } from './pendingAppleWebSignIn';

/** Link from Settings: the same trip as a sign-in, on the open session, ending in the account's updated links. */
const LINK_FLOW: AppleWebFlow<SignInLink[]> = {
  mode: 'link',
  start: startAppleWebLink,
  redeem: completeAppleWebLink,
};

/** Android's Apple link: Apple's page in the browser, then back. */
export function linkAppleOnWeb(signal: AbortSignal): Promise<AppleWebOutcome<SignInLink[]>> {
  return runAppleWeb(LINK_FLOW, signal);
}

/**
 * Finishes a link whose trip outlived the screen that started it, or the app: the link back is waiting and so is the
 * record. Null when there is no such trip, which leaves any sign-in's own link where it is.
 */
export async function finishWaitingAppleLink(signal: AbortSignal): Promise<AppleWebOutcome<SignInLink[]> | null> {
  if (pendingAppleMode() !== 'link') return null;
  const url = takeAppleReturn();
  if (!url) return null;
  const outcome = await finishAppleWebRun(LINK_FLOW, url, signal);
  return outcome.kind === 'ignored' ? null : outcome;
}

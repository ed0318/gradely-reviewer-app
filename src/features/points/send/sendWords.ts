import type { IconName } from '@/components/Icon';
import { isEarnPointsOn } from '../earnPointsSwitch';
import { describeWholePoints } from '../pointWords';
import { BELOW_ZERO_SEND_REASON } from '../refundWords';
import { spellPublicIdForScreenReader } from '@/lib/publicId';
import { MAX_POINTS_PER_SEND, type PointsError, type RecipientIdError } from './sendPointsForm';
import type { ConfirmProblem, FormBanner } from './sendPointsState';

/** What Send points says (words from the copy deck, section 4). Pure, so it is tested. */

/** The rule that points received (and, while Earn points is on, points from ads) cannot be sent on. */
export function describeUnsendableRule(isEarnOn: boolean = isEarnPointsOn): string {
  return isEarnOn ? 'Points from ads and points sent to you cannot be sent on.' : 'Points sent to you cannot be sent on.';
}

export function describeRecipientIdError(error: RecipientIdError | null): string | null {
  switch (error) {
    case 'empty':
      return 'Enter their User ID.';
    case 'invalid':
      return 'A User ID is 7 letters and numbers, with no spaces or symbols. Check it and try again.';
    case 'not_found':
      return 'No Gradely Reviewer account has this User ID. Check it, including capital and small letters, then try again.';
    case 'self':
      return "You cannot send points to yourself. Enter a friend's User ID.";
    default:
      return null;
  }
}

/** The field's label and help line, and the Paste button's words. */
export const RECIPIENT_ID_LABEL = 'Their User ID';
export const RECIPIENT_ID_HELP = 'Ask your friend. It is on their Profile. Capital and small letters count.';
export const RECIPIENT_ID_PLACEHOLDER = '7 letters and numbers';
export const PASTE_LABEL = 'Paste';
export const PASTE_ACCESSIBILITY_LABEL = 'Paste their User ID';
export const PASTE_EMPTY_NOTE = 'Nothing to paste yet. Copy their User ID first.';

export function describePointsError(error: PointsError | null, maxPoints: number | null, isEarnOn: boolean = isEarnPointsOn, isBelowZero: boolean = false): string | null {
  const max = maxPoints ?? 0;
  // Below zero after a refund there is nothing to send, and the reason is the balance, not the rule about bought points.
  if (isBelowZero && max === 0 && error !== null) return BELOW_ZERO_SEND_REASON;
  switch (error) {
    case 'invalid':
      if (maxPoints === 0) return 'You have no points to send. Only points you buy can be sent.';
      return `Enter a whole number from 1 to ${(maxPoints ?? MAX_POINTS_PER_SEND).toLocaleString('en-US')}.`;
    case 'over_sendable':
      return max === 0
        ? 'You have no points to send. Only points you buy can be sent.'
        : `You can send up to ${describeWholePoints(max)}. ${describeUnsendableRule(isEarnOn)}`;
    default:
      return null;
  }
}

export type NoteView = { text: string; tone: 'neutral' | 'danger'; icon: IconName };

export function describeFormBanner(banner: FormBanner): NoteView {
  switch (banner) {
    case 'offline':
      return { text: 'You are offline. Nothing was sent yet.', tone: 'neutral', icon: 'wifi' };
    case 'limit':
      return { text: "You have reached today's sending limit. Try again tomorrow.", tone: 'danger', icon: 'error' };
    case 'disabled':
      return { text: 'Sending is not available right now. Try again later.', tone: 'danger', icon: 'error' };
    case 'throttled':
      return { text: 'Too many tries. Wait a minute, then try again.', tone: 'danger', icon: 'error' };
    case 'daily_checks':
      return { text: 'You have checked too many User IDs today. Try again tomorrow.', tone: 'danger', icon: 'error' };
    case 'server':
      return { text: 'Something went wrong on our side. Nothing was sent. Try again in a minute.', tone: 'danger', icon: 'error' };
  }
}

export function describeConfirmProblem(problem: ConfirmProblem): NoteView {
  switch (problem) {
    case 'unclear':
      return { text: 'No answer yet. Tap Try again. Your points will not be sent twice.', tone: 'danger', icon: 'error' };
    case 'server':
      return { text: 'Something went wrong on our side. Tap Try again. Your points will not be sent twice.', tone: 'danger', icon: 'error' };
    case 'changed':
      return { text: 'Something changed since you checked. Go back and check the details again.', tone: 'danger', icon: 'error' };
  }
}

/** "Send 50 points to Ben C.?" */
export const describeConfirmTitle = (points: number, name: string) => `Send ${describeWholePoints(points)} to ${name}?`;

/** "Sent 50 points to Ben C.": one full stop, so a name that ends in an initial's dot does not get two. */
export const describeDoneTitle = (points: number, name: string) => `Sent ${describeWholePoints(points)} to ${name}${name.endsWith('.') ? '' : '.'}`;

/** "User ID BenC4k9": the line under the name on confirm and done, set in the mono face. */
export const describeUserIdLine = (publicId: string) => `User ID ${publicId}`;

/**
 * The name a screen reader should say. An account with no name shows as "User BenC4k9", which a reader
 * would say as a word, so the ID in it is spelled out. A real name is said as it is.
 */
export function describeSpokenName(name: string, publicId: string | null): string {
  if (publicId === null || name !== `User ${publicId}`) return name;
  return `User ${spellPublicIdForScreenReader(publicId)}`;
}

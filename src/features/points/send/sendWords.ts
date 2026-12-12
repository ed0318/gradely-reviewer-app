import type { IconName } from '@/components/Icon';
import { isEarnPointsOn } from '../earnPointsSwitch';
import { describeWholePoints } from '../pointWords';
import { BELOW_ZERO_SEND_REASON } from '../refundWords';
import { MAX_POINTS_PER_SEND, type EmailError, type PointsError } from './sendPointsForm';
import type { ConfirmProblem, FormBanner } from './sendPointsState';

/** What Send points says (words from the copy deck, section 4). Pure, so it is tested. */

/** The rule that points received (and, while Earn points is on, points from ads) cannot be sent on. */
export function describeUnsendableRule(isEarnOn: boolean = isEarnPointsOn): string {
  return isEarnOn ? 'Points from ads and points sent to you cannot be sent on.' : 'Points sent to you cannot be sent on.';
}

export function describeEmailError(error: EmailError | null): string | null {
  switch (error) {
    case 'empty':
      return 'Enter their email.';
    case 'invalid':
      return 'Enter a valid email.';
    case 'not_found':
      return 'No Gradely Reviewer account uses this email. Check the spelling and try again.';
    case 'self':
      return "You cannot send points to yourself. Enter someone else's email.";
    default:
      return null;
  }
}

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

/** A masked email stands in for a name when the account has none; the email line is then not repeated. */
export const isMaskedName = (name: string) => name.includes('•');

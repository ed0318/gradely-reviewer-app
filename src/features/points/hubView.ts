import type { AdStatus } from '@/api/pointAds';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { describeAdsLeft, describeNextRound } from './earnView';
import { describePoints, describeWholePoints, floorToWholePoints } from './pointWords';

/** What the Points tab says (words from the copy deck). Pure, so it is tested. */

/** "You can send up to 95 points", or why there is nothing to send. Null while the amount is unknown. */
export function describeSendable(sendableUnits: number | null): string | null {
  if (sendableUnits === null) return null;
  const max = floorToWholePoints(sendableUnits);
  if (max === 0) return 'You have no points to send. Only points you buy can be sent.';
  return `You can send up to ${describeWholePoints(max)}`;
}

export function describeSendRow(sendableUnits: number | null): string {
  return sendableUnits !== null && floorToWholePoints(sendableUnits) === 0 ? 'Buy points to send' : 'To anyone with a Gradely Reviewer account';
}

export function describeBuyRow(cheapestPrice: string | null): string | null {
  return cheapestPrice ? `From ${cheapestPrice}` : null;
}

export type EarnRowView = {
  subtitle: string;
  /** The second line: how many ads are left, when the round resets, or that the internet is needed. */
  detail: string | null;
  accessibilityLabel: string;
};

/**
 * The Earn row from the latest ad status. Null when the server has ads
 * switched off: the row is then not drawn at all. `isOffline`: the last read
 * failed for want of the internet.
 */
export function describeEarnRow(status: AdStatus | null, isOffline: boolean, timeZone?: string): EarnRowView | null {
  if (status && !status.enabled) return null;
  const perAd = status ? describePoints(status.unitsPerAd) : describePoints(UNITS_PER_POINT);
  const subtitle = `Watch an ad · +${perAd}`;
  if (!status) {
    return { subtitle, detail: isOffline ? 'Needs the internet' : null, accessibilityLabel: `Earn points. Watch an ad to earn ${perAd}.${isOffline ? ' Needs the internet.' : ''}` };
  }
  const isUsedUp = status.reason === 'window_cap';
  const detail = isOffline ? 'Needs the internet' : isUsedUp ? describeNextRound(status.nextResetAt, timeZone) : describeAdsLeft(status.adsLeft, status.adsPerWindow);
  return { subtitle, detail, accessibilityLabel: `Earn points. Watch an ad to earn ${perAd}. ${detail.replace(/\.$/, '')}.` };
}

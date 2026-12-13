import type { AdStatus } from '@/api/pointAds';
import { AD_TIME_ZONE } from './ads/reportAd';
import { describeAdsLeft, describeNextAd } from './earnView';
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
  /** The second line: how many ads are left, when the next one is, or that the internet is needed. */
  detail: string | null;
  accessibilityLabel: string;
};

/**
 * The Earn row from the latest ad status. Null when the server has ads
 * switched off: the row is then not drawn at all. `isOffline`: the last read
 * failed for want of the internet. With no status yet the row names no amount:
 * the reward is the server's, never a constant here. The bonus is never shown
 * on this row.
 */
export function describeEarnRow(status: AdStatus | null, isOffline: boolean, timeZone: string = AD_TIME_ZONE): EarnRowView | null {
  if (status && !status.enabled) return null;
  if (!status) {
    return {
      subtitle: 'Watch an ad',
      detail: isOffline ? 'Needs the internet' : null,
      accessibilityLabel: `Earn points. Watch an ad.${isOffline ? ' Needs the internet.' : ''}`,
    };
  }
  const perAd = describePoints(status.unitsPerAd);
  const isUsedUp = status.reason === 'window_cap';
  // The row's lines have no full stop: "Next ad at 8:00 PM".
  const nextAd = describeNextAd(status.nextSlotAt, true, timeZone).replace(/\.$/, '');
  const detail = isOffline ? 'Needs the internet' : isUsedUp && nextAd ? nextAd : describeAdsLeft(status.adsLeft, status.adsPerWindow);
  return {
    subtitle: `Watch an ad · +${perAd}`,
    detail,
    accessibilityLabel: `Earn points. Watch an ad to earn ${perAd}. ${detail}.`,
  };
}

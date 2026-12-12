import type { IconName } from '@/components/Icon';
import type { AdStatus } from '@/api/pointAds';
import type { AdFlowState } from './ads/rewardedAdFlow';
import { describePoints, formatClockTime } from './pointWords';
import { isBalanceBelowZero } from './refundWords';

/**
 * What the Earn screen says and shows for each phase of the ad flow
 * (docs/specs/reviewer-points-themes-flow.md section 2, words from the copy
 * deck). Pure, so every phase is tested without a screen.
 */

export type EarnNote = { text: string; icon: IconName; tone: 'neutral' | 'danger' | 'saved' };

export type EarnFooter =
  /** The Watch button, or Try again after a failure. */
  | { kind: 'button'; label: string; accessibilityLabel: string; isBusy: boolean; isDisabled: boolean }
  /** This round is used up: the button is replaced by the words. */
  | { kind: 'capped'; text: string };

export type EarnView = { note: EarnNote | null; footer: EarnFooter };

const WORKING_PHASES: ReadonlyArray<AdFlowState['phase']> = ['loading', 'showing', 'confirming', 'slow'];
const SERVER_TROUBLE = 'Something went wrong on our side. Try again in a minute.';

/** "Watch an ad · +1 point". */
export function describeWatchLabel(unitsPerAd: number): string {
  return `Watch an ad · +${describePoints(unitsPerAd)}`;
}

/** "Each finished ad is +1 point." */
export function describeReward(unitsPerAd: number): string {
  return `Each finished ad is +${describePoints(unitsPerAd)}.`;
}

/** "7 of 10 ads left this round", or "1 ad left this round". */
export function describeAdsLeft(adsLeft: number, adsPerWindow: number): string {
  return adsLeft === 1 ? '1 ad left this round' : `${adsLeft} of ${adsPerWindow} ads left this round`;
}

export function describeNextRound(nextResetAt: string, timeZone?: string): string {
  return `Next round at ${formatClockTime(nextResetAt, timeZone)}.`;
}

/** "You have watched this round's 7 ads. More at 12:00 PM." */
export function describeCapped(adsPerWindow: number, nextResetAt: string, timeZone?: string): string {
  return `You have watched this round's ${adsPerWindow} ads. More at ${formatClockTime(nextResetAt, timeZone)}.`;
}

/** The 0 to 1 share of the round's ads still left, for the bar. */
export function describeAdsLeftShare(adsLeft: number, adsPerWindow: number): number {
  return adsPerWindow > 0 ? Math.max(0, Math.min(1, adsLeft / adsPerWindow)) : 0;
}

/** "143 points", or "minus 1 point" below zero: the unit word follows the size of the amount, never its sign. */
function describeBalanceInSentence(balanceUnits: number): string {
  return isBalanceBelowZero(balanceUnits) ? `minus ${describePoints(Math.abs(balanceUnits))}` : describePoints(balanceUnits);
}

function describeNote(state: AdFlowState, status: AdStatus, balanceUnits: number | null): EarnNote | null {
  switch (state.phase) {
    case 'confirming':
      return { icon: 'clock', tone: 'neutral', text: 'Adding your point…' };
    case 'granted': {
      const gained = `+${describePoints(state.unitsGained ?? status.unitsPerAd)}.`;
      return { icon: 'check', tone: 'saved', text: balanceUnits === null ? gained : `${gained} You have ${describeBalanceInSentence(balanceUnits)}.` };
    }
    case 'slow':
      return { icon: 'clock', tone: 'neutral', text: 'Your point is on its way. It will show here by itself.' };
    case 'closedEarly':
      return { icon: 'info', tone: 'neutral', text: 'You closed the ad before the end, so no point this time.' };
    case 'noFill':
      return { icon: 'info', tone: 'neutral', text: 'No ad is ready right now. Try again in a minute.' };
    case 'offline':
      return { icon: 'wifi', tone: 'neutral', text: 'Ads need the internet. You are offline.' };
    case 'error':
      return {
        icon: 'error',
        tone: 'danger',
        text: state.reason === 'throttled' ? 'Too many tries. Wait a minute, then try again.' : SERVER_TROUBLE,
      };
    case 'idle':
      if (state.reason === 'gave_up') {
        return { icon: 'clock', tone: 'neutral', text: 'Your point has not shown yet. It will be added to your balance when it arrives. You can leave this screen.' };
      }
      return null;
    default:
      return null;
  }
}

/**
 * The note and the pinned footer for the flow's phase. `status` is the server's
 * latest word on the round: when it says the round is used up the button gives
 * way to the cap message, whatever the flow itself last did.
 */
export function describeEarnView(state: AdFlowState, status: AdStatus, balanceUnits: number | null, timeZone?: string): EarnView {
  const note = describeNote(state, status, balanceUnits);
  const watchLabel = describeWatchLabel(status.unitsPerAd);

  const isWorking = WORKING_PHASES.includes(state.phase);
  if (state.phase === 'capped' || (status.reason === 'window_cap' && !isWorking)) {
    return { note, footer: { kind: 'capped', text: describeCapped(status.adsPerWindow, status.nextResetAt, timeZone) } };
  }

  switch (state.phase) {
    case 'loading':
      return { note, footer: { kind: 'button', label: 'Loading ad…', accessibilityLabel: 'Getting an ad ready', isBusy: true, isDisabled: false } };
    case 'showing':
      return { note, footer: { kind: 'button', label: watchLabel, accessibilityLabel: watchLabel, isBusy: false, isDisabled: true } };
    case 'confirming':
    case 'slow':
      return { note, footer: { kind: 'button', label: 'Adding your point…', accessibilityLabel: 'Adding your point', isBusy: state.phase === 'confirming', isDisabled: state.phase === 'slow' } };
    case 'noFill':
    case 'offline':
    case 'error':
      return { note, footer: { kind: 'button', label: 'Try again', accessibilityLabel: 'Try again', isBusy: false, isDisabled: false } };
    default:
      return {
        note,
        footer: { kind: 'button', label: watchLabel, accessibilityLabel: `Watch an ad to earn ${describePoints(status.unitsPerAd)}`, isBusy: false, isDisabled: false },
      };
  }
}

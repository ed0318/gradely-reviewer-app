import type { IconName } from '@/components/Icon';
import type { AdBonus, AdStatus } from '@/api/pointAds';
import { AD_TIME_ZONE } from './ads/reportAd';
import type { AdFlowState } from './ads/rewardedAdFlow';
import { describePoints, formatClockTime } from './pointWords';
import { isBalanceBelowZero } from './refundWords';

/**
 * What the Earn screen says and shows for each phase of the ad flow (words:
 * docs/specs/reviewer-admob-earn.md, "Copy (final)"). Pure, so every phase is
 * tested without a screen. The ad window is rolling, so there is no "round":
 * an ad frees its slot 12 hours after it was watched. Every time is shown in
 * Asia/Manila, never in the phone's zone.
 */

export type EarnNote = { text: string; icon: IconName; tone: 'neutral' | 'danger' | 'saved' };

export type EarnFooter =
  /** The Watch button, or Try again after a failure. */
  | { kind: 'button'; label: string; accessibilityLabel: string; isBusy: boolean; isDisabled: boolean }
  /** Every ad in the window is used: the button is replaced by the words. */
  | { kind: 'capped'; text: string };

export type EarnView = {
  note: EarnNote | null;
  footer: EarnFooter;
  /** "Bonus: 37 of 100 in the last 5 days", pinned above the button so the progress shows before every ad. Null with the bonus off. */
  bonusLine: string | null;
  /** An ad has just been on screen: "Report this ad" is offered under the note. */
  canReportAd: boolean;
};

const WORKING_PHASES: ReadonlyArray<AdFlowState['phase']> = ['loading', 'showing', 'confirming', 'slow'];
const NO_AD_READY = 'No ad is ready right now. Try again in a minute.';
const SERVER_TROUBLE = 'Something went wrong on our side. Try again in a minute.';

/** "Watch an ad · +0.5 points". */
export function describeWatchLabel(unitsPerAd: number): string {
  return `Watch an ad · +${describePoints(unitsPerAd)}`;
}

/** "Each finished ad is +0.5 points." */
export function describeReward(unitsPerAd: number): string {
  return `Each finished ad is +${describePoints(unitsPerAd)}.`;
}

/** "7 of 10 ads left", also for 1. */
export function describeAdsLeft(adsLeft: number, adsPerWindow: number): string {
  return `${adsLeft} of ${adsPerWindow} ads left`;
}

/** "One more ad at 8:00 PM." while some are left, "Next ad at 8:00 PM." when none are. Empty with no time to name. */
export function describeNextAd(nextSlotAt: string | null, isCapped: boolean, timeZone: string = AD_TIME_ZONE): string {
  const time = formatClockTime(nextSlotAt, timeZone);
  if (!time) return '';
  return isCapped ? `Next ad at ${time}.` : `One more ad at ${time}.`;
}

/** "You have watched 10 ads. Your next ad is at 8:00 PM." */
export function describeCapped(adsPerWindow: number, nextSlotAt: string | null, timeZone: string = AD_TIME_ZONE): string {
  const time = formatClockTime(nextSlotAt, timeZone);
  return `You have watched ${adsPerWindow} ads.${time ? ` Your next ad is at ${time}.` : ' Your next ad will be ready soon.'}`;
}

/** The 0 to 1 share of the window's ads still left, for the bar. */
export function describeAdsLeftShare(adsLeft: number, adsPerWindow: number): number {
  return adsPerWindow > 0 ? Math.max(0, Math.min(1, adsLeft / adsPerWindow)) : 0;
}

/** "5 days" for a whole number of days, otherwise hours ("36 hours"). */
export function describeBonusPeriod(periodHours: number): string {
  if (periodHours % 24 === 0) {
    const days = periodHours / 24;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  return `${periodHours} hours`;
}

/** "37 of 100 in the last 5 days". */
export function describeBonusProgress(bonus: AdBonus): string {
  return `${bonus.adsCounted} of ${bonus.adsRequired} in the last ${describeBonusPeriod(bonus.periodHours)}`;
}

/** "Watch 100 ads in any 5 days for +5 points." An offer, never a promise. */
export function describeBonusOffer(bonus: AdBonus): string {
  return `Watch ${bonus.adsRequired} ads in any ${describeBonusPeriod(bonus.periodHours)} for +${describePoints(bonus.bonusUnits)}.`;
}

/** "Ads you watched more than 5 days ago stop counting." */
export function describeBonusExpiry(bonus: AdBonus): string {
  return `Ads you watched more than ${describeBonusPeriod(bonus.periodHours)} ago stop counting.`;
}

/** The pinned footer line: "Bonus: 37 of 100 in the last 5 days". */
export function describeBonusFooterLine(bonus: AdBonus): string {
  return `Bonus: ${describeBonusProgress(bonus)}`;
}

/** One spoken label for the status card, leaving out what is hidden. The bonus block has its own (`describeBonusBlockLabel`). */
export function describeStatusCardLabel(status: AdStatus): string {
  const parts = [describeReward(status.unitsPerAd), `${describeAdsLeft(status.adsLeft, status.adsPerWindow)}.`];
  const next = status.adsLeft < status.adsPerWindow ? describeNextAd(status.nextSlotAt, status.adsLeft === 0) : '';
  if (next) parts.push(next);
  return parts.join(' ');
}

/** "5 more points", "1 more point": the unit word follows the size of the amount. */
function describeMorePoints(units: number): string {
  return describePoints(units).replace(/^(\S+) /, '$1 more ');
}

/** "Bonus. 37 of 100 ads in the last 5 days. Watch 100 ads in any 5 days for 5 more points." */
export function describeBonusBlockLabel(bonus: AdBonus): string {
  const period = describeBonusPeriod(bonus.periodHours);
  return `Bonus. ${bonus.adsCounted} of ${bonus.adsRequired} ads in the last ${period}. Watch ${bonus.adsRequired} ads in any ${period} for ${describeMorePoints(bonus.bonusUnits)}.`;
}

/** "143 points", or "minus 1 point" below zero: the unit word follows the size of the amount, never its sign. */
function describeBalanceInSentence(balanceUnits: number): string {
  return isBalanceBelowZero(balanceUnits) ? `minus ${describePoints(Math.abs(balanceUnits))}` : describePoints(balanceUnits);
}

function describeGranted(state: AdFlowState, status: AdStatus, balanceUnits: number | null): EarnNote {
  const gained = `+${describePoints(state.unitsGained ?? status.unitsPerAd)}`;
  const balance = balanceUnits === null ? '' : ` You have ${describeBalanceInSentence(balanceUnits)}.`;
  if (state.bonusUnitsGained !== null && status.bonus) {
    return { icon: 'check', tone: 'saved', text: `Galing! ${gained}, and +${describePoints(state.bonusUnitsGained)} bonus for ${status.bonus.adsRequired} ads.${balance}` };
  }
  return { icon: 'check', tone: 'saved', text: `${gained}.${balance}` };
}

function describeNote(state: AdFlowState, status: AdStatus, balanceUnits: number | null): EarnNote | null {
  switch (state.phase) {
    case 'confirming':
      return { icon: 'clock', tone: 'neutral', text: 'Adding your points…' };
    case 'granted':
      return describeGranted(state, status, balanceUnits);
    case 'slow':
      return { icon: 'clock', tone: 'neutral', text: 'Your points are on the way. They will appear here on their own.' };
    case 'closedEarly':
      return { icon: 'info', tone: 'neutral', text: 'You closed the ad before the end, so no points this time.' };
    case 'noFill':
      return { icon: 'info', tone: 'neutral', text: NO_AD_READY };
    case 'offline':
      return { icon: 'wifi', tone: 'neutral', text: 'Ads need the internet. You are offline.' };
    case 'consentNeeded':
      // Neutral, not danger: declining is the person's choice.
      return { icon: 'info', tone: 'neutral', text: 'Ads need your OK first. Tap Watch an ad to see your choices again.' };
    case 'error':
      // Google's consent step failing is nobody's fault to name: the same calm line as "no ad".
      if (state.reason === 'consent_error') return { icon: 'info', tone: 'neutral', text: NO_AD_READY };
      return {
        icon: 'error',
        tone: 'danger',
        text: state.reason === 'throttled' ? 'Too many tries. Wait a minute, then try again.' : SERVER_TROUBLE,
      };
    case 'idle':
      if (state.reason === 'gave_up') {
        return { icon: 'clock', tone: 'neutral', text: 'Your points have not shown yet. If the ad counted, they will be added to your balance when they arrive. You can leave this screen.' };
      }
      return null;
    default:
      return null;
  }
}

function describeFooter(state: AdFlowState, status: AdStatus, timeZone: string): EarnFooter {
  const watchLabel = describeWatchLabel(status.unitsPerAd);
  const isWorking = WORKING_PHASES.includes(state.phase);
  if (state.phase === 'capped' || (status.reason === 'window_cap' && !isWorking)) {
    return { kind: 'capped', text: describeCapped(status.adsPerWindow, status.nextSlotAt, timeZone) };
  }

  switch (state.phase) {
    case 'loading':
      return { kind: 'button', label: 'Loading ad…', accessibilityLabel: 'Getting an ad ready', isBusy: true, isDisabled: false };
    case 'showing':
      return { kind: 'button', label: watchLabel, accessibilityLabel: watchLabel, isBusy: false, isDisabled: true };
    case 'confirming':
    case 'slow':
      return { kind: 'button', label: 'Adding your points…', accessibilityLabel: 'Adding your points', isBusy: state.phase === 'confirming', isDisabled: state.phase === 'slow' };
    case 'noFill':
    case 'offline':
    case 'error':
      return { kind: 'button', label: 'Try again', accessibilityLabel: 'Try again', isBusy: false, isDisabled: false };
    default:
      return { kind: 'button', label: watchLabel, accessibilityLabel: `Watch an ad to earn ${describePoints(status.unitsPerAd)}`, isBusy: false, isDisabled: false };
  }
}

/** Phases after an ad was on screen: the student may want to report it. */
function canReport(state: AdFlowState): boolean {
  return state.phase === 'granted' || state.phase === 'closedEarly' || state.phase === 'slow' || (state.phase === 'idle' && state.reason === 'gave_up');
}

/**
 * The note and the pinned footer for the flow's phase. `status` is the server's
 * latest word on the window: when it says every ad is used the button gives way
 * to the cap message, whatever the flow itself last did.
 */
export function describeEarnView(state: AdFlowState, status: AdStatus, balanceUnits: number | null, timeZone: string = AD_TIME_ZONE): EarnView {
  return {
    note: describeNote(state, status, balanceUnits),
    footer: describeFooter(state, status, timeZone),
    bonusLine: status.bonus ? describeBonusFooterLine(status.bonus) : null,
    canReportAd: canReport(state),
  };
}

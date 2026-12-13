import type { AdBonus } from '@/api/pointAds';
import { describeBonusPeriod } from '../earnView';
import { describePoints } from '../pointWords';

export type ExplainerNumbers = {
  unitsPerAd: number;
  adsPerWindow: number;
  windowHours: number;
  /** Null with the bonus off: its step is left out. */
  bonus: AdBonus | null;
};

/**
 * The explainer's steps in order (words: docs/specs/reviewer-admob-earn.md, "Copy (final)", section 6). Every number is
 * the server's, never typed in here. The window is rolling: each ad frees its slot after `windowHours`.
 */
export function describeExplainerSteps({ unitsPerAd, adsPerWindow, windowHours, bonus }: ExplainerNumbers): string[] {
  const steps = [
    `Watch an ad. It takes about 30 seconds and may play sound. Each finished ad is +${describePoints(unitsPerAd)}.`,
    'Close it early and you get no points.',
    `You can watch ${adsPerWindow} ads in any ${windowHours} hours. Each one frees up ${windowHours} hours after you watched it.`,
  ];
  if (bonus) {
    steps.push(`Watch ${bonus.adsRequired} ads in any ${describeBonusPeriod(bonus.periodHours)} and get a bonus of +${describePoints(bonus.bonusUnits)}. Your count shows before every ad.`);
  }
  steps.push('Points from ads stay with you. They cannot be sent to anyone, and they never expire.');
  return steps;
}

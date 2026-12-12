import { formatPoints, pointWord, UNITS_PER_POINT } from '@/lib/pointUnits';

/** What a refused exam needed: the item count and its price in units. */
export type ExamNeed = { itemCount: number; neededUnits: number };

/**
 * The Not enough points sheet's title: "A 30-item exam needs 7.5 points. You have 4." Below zero the title is the same;
 * the reason goes in its own line (`BELOW_ZERO_EXAM_REASON`). Without a price (a retake stopped on the phone before the
 * server was asked, so its item count was never read) the title says only the plain fact and the balance.
 */
export function describeNotEnoughTitle(balanceUnits: number | null, need: ExamNeed | null): string {
  const balanceText = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  if (need === null) return `You do not have enough points for this exam. Your balance is ${balanceText} ${pointWord(Math.abs(balanceUnits ?? 0) / UNITS_PER_POINT)}.`;
  return `A ${need.itemCount}-item exam needs ${formatPoints(need.neededUnits)} points. You have ${balanceText}.`;
}

import { formatPoints, pointWord, UNITS_PER_EXAM_ITEM, UNITS_PER_POINT } from '@/lib/pointUnits';

/**
 * Step 2's first line: "You have 8 points, enough for 32 exam items." From the balance already on the phone.
 * Null (no line) when the balance was never read or there is nothing to spend, so the step never states a number it does not know.
 * "You have", not "You start with": it stays true if the balance is not the welcome gift.
 */
export function describeOnboardingBalance(balanceUnits: number | null): string | null {
  if (balanceUnits === null || balanceUnits <= 0) return null;
  const items = Math.floor(balanceUnits / UNITS_PER_EXAM_ITEM);
  return `You have ${formatPoints(balanceUnits)} ${pointWord(balanceUnits / UNITS_PER_POINT)}, enough for ${items} exam ${items === 1 ? 'item' : 'items'}.`;
}

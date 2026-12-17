/** The pass mark: 75% of the exam's points. Built in; there is no setting for it. */
export const PASSING_PERCENT = 75;

/**
 * Whether a score passes. A pass is `score * 100 >= PASSING_PERCENT * totalPoints`; an exam with no points
 * (nothing scored yet, or only unmarked essays) never passes. Points carry at most two decimals
 * (`roundPoints`), so the sum is done in hundredths as whole numbers and float dust cannot flip a result.
 */
export function isPassingScore(score: number, totalPoints: number): boolean {
  const scoreHundredths = Math.round(score * 100);
  const totalHundredths = Math.round(totalPoints * 100);
  if (totalHundredths <= 0) return false;
  return scoreHundredths * 100 >= PASSING_PERCENT * totalHundredths;
}

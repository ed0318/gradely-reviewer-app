/**
 * Points are stored and computed as whole units: 1 point = 4 units, and one
 * exam item costs exactly 1 unit (0.25 point). Units turn into points only for
 * display, so no float ever touches a balance. The price per item is set here
 * and on the server (reviewer-api charges it); the two must match.
 */
export const UNITS_PER_POINT = 4;
export const UNITS_PER_EXAM_ITEM = 1;
export const MAX_EXAM_ITEMS = 100;

/** Whole points (a pack size) as units. Throws on a fraction, which only display code may produce. */
export function convertPointsToUnits(points: number): number {
  if (!Number.isInteger(points)) throw new RangeError(`Whole points only, got ${points}.`);
  return points * UNITS_PER_POINT;
}

/** What an exam of `itemCount` items costs, in units. */
export function calculateExamCostUnits(itemCount: number): number {
  if (!Number.isInteger(itemCount) || itemCount < 1 || itemCount > MAX_EXAM_ITEMS) {
    throw new RangeError(`An exam has 1 to ${MAX_EXAM_ITEMS} items, got ${itemCount}.`);
  }
  return itemCount * UNITS_PER_EXAM_ITEM;
}

/** The most items an exam on a topic with `questionCount` questions can have. */
export function findMaxExamItems(questionCount: number): number {
  return Math.max(0, Math.min(MAX_EXAM_ITEMS, Math.floor(questionCount)));
}

const QUARTER_SUFFIXES = ['', '.25', '.5', '.75'] as const;

/**
 * Units as a point amount for display: 30 → "7.5", 1 → "0.25",
 * 6080 → "1,520". Integer math only.
 */
export function formatPoints(units: number): string {
  if (!Number.isInteger(units)) throw new RangeError(`Units are whole numbers, got ${units}.`);
  const sign = units < 0 ? '−' : '';
  const absolute = Math.abs(units);
  const wholePoints = Math.floor(absolute / UNITS_PER_POINT);
  const quarter = absolute % UNITS_PER_POINT;
  return `${sign}${wholePoints.toLocaleString('en-US')}${QUARTER_SUFFIXES[quarter]}`;
}

/**
 * A price with its unit word: "0.25 points", "1 point", "1.25 points". "Point" is used only for exactly
 * 1 point (4 units); every other amount, including 0.75, says "points". One place, so the retake buttons
 * on Results and Weak spots cannot drift apart.
 */
export function formatPointsWithUnit(units: number): string {
  return `${formatPoints(units)} ${units === UNITS_PER_POINT ? 'point' : 'points'}`;
}

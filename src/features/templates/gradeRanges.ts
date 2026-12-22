import type { GradeRange, SchoolGrade } from './templateTypes';

/**
 * Pure helpers for a set's grade range. `scripts/templateSubjectKeys.mjs` repeats `parseGradeSpan` for the content lint and
 * the refile script, and a test holds both to the same answers.
 */

/** True for a whole number from 1 to 12, the DepEd K–12 grades. */
export function isSchoolGrade(value: unknown): value is SchoolGrade {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12;
}

/** True when the grade is one the set is for. A set with no range (College, Board exam) is for no grade. */
export function isGradeInRange(grade: SchoolGrade, range: GradeRange | null): boolean {
  return range !== null && grade >= range.from && grade <= range.to;
}

const GRADE_SPAN_TEXT = /^Grades (\d{1,2}) to (\d{1,2})$/;

/**
 * The range of the old text spans (`'Grades 4 to 6'`), or null for null. The text is only in the frozen refile map
 * (`scripts/template-topic-map.json`); the content files hold ranges. Text it does not know throws, so a typo is not a quiet null.
 */
export function parseGradeSpan(text: string | null): GradeRange | null {
  if (text === null) return null;
  const match = GRADE_SPAN_TEXT.exec(text);
  const from = match ? Number(match[1]) : 0;
  const to = match ? Number(match[2]) : 0;
  if (!isSchoolGrade(from) || !isSchoolGrade(to) || from > to) throw new RangeError(`Not a grade span: "${text}"`);
  return { from, to };
}

import { isSchoolGrade } from './gradeRanges';
import type { SchoolGrade } from './templateTypes';

/** The `grade` route param ('1'..'12') of the two subject screens. Missing, empty or anything else reads as no grade: every set shows. */
export function parseGradeParam(value: string | string[] | undefined): SchoolGrade | null {
  const text = Array.isArray(value) ? value[0] : value;
  if (text === undefined || !/^\d{1,2}$/.test(text)) return null;
  const grade = Number(text);
  return isSchoolGrade(grade) ? grade : null;
}

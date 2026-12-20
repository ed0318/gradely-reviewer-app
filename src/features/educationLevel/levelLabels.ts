import type { EducationLevel } from '@/api/educationLevel';

/** What a person reads for each education level. Strings live here, not in the screens. */
export const LEVEL_LABELS: Record<EducationLevel, string> = {
  elementary: 'Elementary',
  high_school: 'High School',
  college: 'College',
  board_exam: 'Board exam / Licensure',
  other: 'Other',
};

/** What a person reads for their level: `Other` shows what they typed. */
export function describeEducationLevel(level: EducationLevel, otherText: string | null): string {
  if (level === 'other') return otherText?.trim() || LEVEL_LABELS.other;
  return LEVEL_LABELS[level];
}

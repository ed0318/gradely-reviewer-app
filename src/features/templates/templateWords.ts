import type { EducationLevel } from '@/api/educationLevel';

/** The words for the levels and the templates. Strings live here, not in the screens. */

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

export const TEMPLATE_WORDS = {
  disclaimer: 'Practice questions written by Gradely. Not affiliated with DepEd, CHED, PRC or CSC. These are not actual board exam questions.',
  comingSoon: 'Coming soon',
  readyMadeTag: 'From template',
  otherEmptyTitle: 'No templates for this yet',
  otherEmptySubtitle: 'Ready-made topics are for the school levels and board exams. Tap "Write my own questions" to make your own.',
  boardComingSoonTitle: 'Coming soon',
  boardComingSoonSubtitle: 'Questions for this exam are not ready yet. LET questions are ready now.',
  noLevelTitle: 'Pick your level first',
  noLevelSubtitle: 'Templates match what you are reviewing for. Set your level in Settings, under Education level.',
} as const;

export function describeTemplateCount(itemCount: number): string {
  return `${itemCount} ${itemCount === 1 ? 'question' : 'questions'}`;
}

/** "Import 40 questions"; "Add 5 questions" once the topic already exists; "Nothing new to add" when everything is in. */
export function describeImportButton(tickedCount: number, hasTopic: boolean): string {
  if (tickedCount === 0) return hasTopic ? 'Nothing new to add' : 'Import';
  return `${hasTopic ? 'Add' : 'Import'} ${describeTemplateCount(tickedCount)}`;
}

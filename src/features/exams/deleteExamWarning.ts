import type { CascadeItem } from '@/components/ConfirmDeleteModal';

/**
 * What deleting an exam removes and what it leaves, for the confirmation on the exam detail and on Results (mockup 15).
 * `attemptCount` does not count an attempt still waiting for internet, so it can be 0.
 */
export function buildDeleteExamWarning(attemptCount: number): { cascadeItems: CascadeItem[]; keepItems: CascadeItem[] } {
  return {
    cascadeItems: [describeAttempts(attemptCount), { label: 'Points already used', detail: 'They are not refunded.' }],
    keepItems: [{ label: 'The topic and its questions', detail: 'Stay. You can make a new exam from it anytime.' }],
  };
}

function describeAttempts(attemptCount: number): CascadeItem {
  if (attemptCount === 0) return { label: 'This exam', detail: 'It has no attempts yet.' };
  if (attemptCount === 1) return { label: 'The attempt and its score', detail: 'Removed. It no longer counts in Weak spots.' };
  return { label: `All ${attemptCount} attempts and their scores`, detail: 'Removed. They no longer count in Weak spots.' };
}

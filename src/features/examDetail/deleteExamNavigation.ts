import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';
import { EXAM_DETAIL } from './examDetailText';

/** Said once the screen below appears: the screen changes under the student, so something must say it worked. */
export function announceExamDeleted(): void {
  AccessibilityInfo.announceForAccessibility(EXAM_DETAIL.deleteDone);
}

/** After a delete on the detail: back to the screen below it (Exams or Home), or the Exams tab if nothing is below. */
export function leaveDeletedExamDetail(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/exams');
  announceExamDeleted();
}

/**
 * After a delete on Results: the Exams tab, with every screen above the tabs cleared, so no screen of the deleted
 * exam (its detail, under Results) is left in the stack. `dismissTo` pops to the tabs route that is already at the
 * bottom of the stack and opens Exams in it, in one step.
 */
export function leaveToExamsTabAfterDelete(): void {
  router.dismissTo('/exams');
  announceExamDeleted();
}

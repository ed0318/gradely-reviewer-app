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

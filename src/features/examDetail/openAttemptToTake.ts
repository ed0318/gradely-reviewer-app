import { router } from 'expo-router';

/** Pushes the take screen for an attempt (Continue, Start, Start now, or a new retake) over the detail. */
export function openAttemptToTake(attemptId: string): void {
  router.push({ pathname: '/exam/[id]/take', params: { id: attemptId } });
}

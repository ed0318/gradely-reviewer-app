import { router } from 'expo-router';

/** Opens one attempt's results over the detail, so Back returns to the detail. */
export function openAttemptResults(attemptId: string): void {
  router.push({ pathname: '/exam/[id]/results', params: { id: attemptId } });
}

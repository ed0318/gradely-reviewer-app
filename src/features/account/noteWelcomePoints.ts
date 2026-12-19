import { OfflineError } from '@/api/errors';
import { listPointTransactions } from '@/api/points';
import { notePointEvents } from '@/features/notices/pointNotices';

/**
 * Right after setup is saved: reads the first page of points history so the sign-up gift becomes the first
 * unread notice (the bell counts it). It is logged without ringing, because the tour opens at once. Never
 * throws and never waits for anyone: offline or a refused read is skipped, and the notice then comes the first
 * time Points history loads (`notePointEvents` is idempotent).
 */
export async function noteWelcomePoints(): Promise<void> {
  try {
    const answer = await listPointTransactions({ page: 1 });
    await notePointEvents(answer.transactions, { isOnShowingScreen: true, isHistoryEmpty: answer.pagination?.total === 0 });
  } catch (error) {
    if (error instanceof OfflineError) return;
    console.warn('[reviewer] welcome points not noted', error);
  }
}

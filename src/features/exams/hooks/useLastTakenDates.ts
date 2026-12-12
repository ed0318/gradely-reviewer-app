import { useLocalQuery } from '@/lib/query';
import { examsQueryKeys } from '../examsQueryKeys';
import { readLastTakenDates } from '../queries';

/**
 * When each exam was last finished, for the Last taken order (`['exams','lastTaken']`). Read only while `isWanted`,
 * so the other orders never pay for it, and again each time the order is picked or an exam change marks it stale.
 * `byExamId` is null until the read lands; `hasFailed` is true after a failed read until Try again has an answer.
 */
export function useLastTakenDates(isWanted: boolean) {
  const { data, lastFailure, isFetching, refetch } = useLocalQuery<ReadonlyMap<string, number>>({
    queryKey: examsQueryKeys.lastTaken,
    queryFn: readLastTakenDates,
    enabled: isWanted,
  });
  return { byExamId: data ?? null, hasFailed: lastFailure !== null && !isFetching, retry: refetch };
}

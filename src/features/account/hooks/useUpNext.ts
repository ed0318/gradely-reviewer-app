import type { UpNextAttempt } from '@/db/repositories/attempts';
import { examsQueryKeys } from '@/features/exams/examsQueryKeys';
import { readUpNext } from '@/features/exams/queries';
import { useLocalQuery } from '@/lib/query';

/**
 * The attempt Home offers next (in progress, ready, or the soonest scheduled): `['exams','upNext']`. It depends on the
 * clock (a scheduled exam turns ready with no save), so it is read each time Home comes back to the front, as well as
 * when an exam change marks it stale. A failed read keeps the card shown. `isLoading` is true until the first answer or failure.
 */
export function useUpNextRead(): { upNext: UpNextAttempt | null; isLoading: boolean } {
  const { data, isLoading } = useLocalQuery<UpNextAttempt | null>({ queryKey: examsQueryKeys.upNext, queryFn: readUpNext, rereadOnFocus: 'always' });
  return { upNext: data ?? null, isLoading };
}

/** Only the attempt, for a screen that does not wait on the read. Home uses `useUpNextRead` so its Next step card is not drawn before the answer. */
export function useUpNext(): UpNextAttempt | null {
  return useUpNextRead().upNext;
}

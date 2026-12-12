import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** The keys of the exam screens' reads. The key is everything that decides the answer. */
export const examsQueryKeys = {
  /** The raw rows of the Exams tab: the search, the segment and the order run in memory, so they are not part of the key. */
  list: [QUERY_ROOTS.exams, 'list'] as const satisfies QueryKey,
  lastTaken: [QUERY_ROOTS.exams, 'lastTaken'] as const satisfies QueryKey,
  reviewed: (limit: number) => [QUERY_ROOTS.exams, 'reviewed', { limit }] as const satisfies QueryKey,
  pendingCharges: [QUERY_ROOTS.exams, 'pendingCharges'] as const satisfies QueryKey,
  upNext: [QUERY_ROOTS.exams, 'upNext'] as const satisfies QueryKey,
  /** One exam's detail screen; its scores read sits under it (`examDetailKey` in `examDetail/queries`). */
  detail: (examId: string) => [QUERY_ROOTS.exams, 'detail', { examId }] as const satisfies QueryKey,
  attempt: (attemptId: string) => [QUERY_ROOTS.exams, 'attempt', { attemptId }] as const satisfies QueryKey,
  results: (attemptId: string) => [QUERY_ROOTS.exams, 'results', { attemptId }] as const satisfies QueryKey,
  /** The topic a new exam is made from. No topic given means the default pick. */
  examChoice: (topicId: string | undefined) => [QUERY_ROOTS.topics, 'examChoice', { topicId: topicId ?? null }] as const satisfies QueryKey,
};

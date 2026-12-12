import { useCallback, useMemo } from 'react';
import type { Exam, ExamAttempt } from '@/db/records';
import { useLocalQuery } from '@/lib/query';
import type { ExamSummary } from '@/features/progress/actions';
import { buildExamDetailView, type ExamDetailView } from '../examDetailView';
import { examDetailKey, examScoresKey, readExamDetail, readExamScores } from '../queries';

export type ExamDetailLoad =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  /** `topicTitle` is null once the topic is deleted. */
  | { status: 'ready'; exam: Exam; topicTitle: string | null; attempts: ExamAttempt[] };

export type ExamScores = { status: 'loading' } | { status: 'error' } | { status: 'ready'; summary: ExamSummary };

/**
 * One exam's detail: the exam, its topic's title and every attempt (small rows, no questions) under
 * `['exams','detail',{examId}]`, and separately its scores (stats and chart) under `…,'scores'`, so a failed scores
 * read leaves the rest of the screen standing. Read when the screen opens and again only when an exam change (or a
 * topic rename) marks it stale, or on `reload` and Try again; the old numbers stay up while it reads. Late results
 * of a read that was left or replaced are dropped.
 */
export function useExamDetail(examId: string) {
  const detail = useLocalQuery({ queryKey: examDetailKey(examId), queryFn: (signal) => readExamDetail(examId, signal) });
  const scoresRead = useLocalQuery({ queryKey: examScoresKey(examId), queryFn: () => readExamScores(examId) });
  const { refetch: refetchDetail } = detail;
  const { refetch: refetchScores } = scoresRead;

  // What is held wins over a failed later read; a failure shows once no read is out (Try again shows loading).
  const detailData = detail.data;
  const detailFailed = detailData?.kind !== 'ready' && detail.lastFailure !== null && !detail.isFetching;
  const load = useMemo<ExamDetailLoad>(() => {
    if (detailData?.kind === 'ready') return { status: 'ready', exam: detailData.exam, topicTitle: detailData.topicTitle, attempts: detailData.attempts };
    if (detailFailed) return { status: 'error' };
    return detailData?.kind === 'missing' ? { status: 'missing' } : { status: 'loading' };
  }, [detailData, detailFailed]);
  const summary = scoresRead.data;
  const scoresFailed = summary === undefined && scoresRead.lastFailure !== null && !scoresRead.isFetching;
  const scores = useMemo<ExamScores>(() => {
    if (summary) return { status: 'ready', summary };
    return scoresFailed ? { status: 'error' } : { status: 'loading' };
  }, [summary, scoresFailed]);

  const view = useMemo<ExamDetailView | null>(() => (load.status === 'ready' ? buildExamDetailView(load.exam, load.attempts) : null), [load]);

  /** Reads again, keeping what is on screen. */
  const reload = useCallback(() => {
    refetchDetail();
    refetchScores();
  }, [refetchDetail, refetchScores]);

  return { load, scores, view, reload, retryExam: refetchDetail, retryScores: refetchScores };
}

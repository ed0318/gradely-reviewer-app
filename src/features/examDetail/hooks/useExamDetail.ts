import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase } from '@/db/client';
import type { Exam, ExamAttempt } from '@/db/records';
import { listAttemptsByExam } from '@/db/repositories/attempts';
import { getExam } from '@/db/repositories/exams';
import { getTopic } from '@/db/repositories/topics';
import { useExamsChangeVersion } from '@/features/exams/examsChangeSignal';
import { loadExamSummary, type ExamSummary } from '@/features/progress/actions';
import { buildExamDetailView, type ExamDetailView } from '../examDetailView';

export type ExamDetailLoad =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  /** `topicTitle` is null once the topic is deleted. */
  | { status: 'ready'; exam: Exam; topicTitle: string | null; attempts: ExamAttempt[] };

export type ExamScores = { status: 'loading' } | { status: 'error' } | { status: 'ready'; summary: ExamSummary };

/**
 * One exam's detail: the exam, its topic's title and every attempt (small rows, no questions), and separately its
 * scores (stats and chart), so a failed scores read leaves the rest of the screen standing. Read when the screen
 * comes into view, when an exam changes elsewhere, and on `reload`; the old numbers stay up while it reads. Late
 * results of a read that was left or replaced are dropped.
 */
export function useExamDetail(examId: string) {
  const changeVersion = useExamsChangeVersion();
  const [readCount, setReadCount] = useState(0);
  const [load, setLoad] = useState<ExamDetailLoad>({ status: 'loading' });
  const [scores, setScores] = useState<ExamScores>({ status: 'loading' });

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      const isCurrent = () => !controller.signal.aborted;
      void (async () => {
        const database = await openDatabase();
        const exam = await getExam(database, examId);
        if (!isCurrent()) return;
        if (!exam) return setLoad({ status: 'missing' });
        const [topic, attempts] = await Promise.all([exam.topicId ? getTopic(database, exam.topicId) : null, listAttemptsByExam(database, examId)]);
        if (isCurrent()) setLoad({ status: 'ready', exam, topicTitle: topic?.title ?? null, attempts });
      })().catch((error: unknown) => {
        console.warn('[reviewer] exam not read', error);
        if (isCurrent()) setLoad((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
      });
      loadExamSummary(examId)
        .then((summary) => {
          if (isCurrent()) setScores({ status: 'ready', summary });
        })
        .catch((error: unknown) => {
          console.warn('[reviewer] exam scores not read', error);
          if (isCurrent()) setScores((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
        });
      return () => controller.abort();
      // `changeVersion` and `readCount` are the triggers: an exam changed elsewhere, and a reload or Try again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [examId, changeVersion, readCount]),
  );

  const view = useMemo<ExamDetailView | null>(() => (load.status === 'ready' ? buildExamDetailView(load.exam, load.attempts) : null), [load]);

  /** Reads again, keeping what is on screen. */
  const reload = useCallback(() => setReadCount((count) => count + 1), []);
  const retryExam = useCallback(() => {
    setLoad({ status: 'loading' });
    setReadCount((count) => count + 1);
  }, []);
  const retryScores = useCallback(() => {
    setScores({ status: 'loading' });
    setReadCount((count) => count + 1);
  }, []);

  return { load, scores, view, reload, retryExam, retryScores };
}

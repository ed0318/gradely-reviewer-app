import { openDatabase } from '@/db/client';
import type { Exam, ExamAttempt } from '@/db/records';
import { listAttemptsByExam } from '@/db/repositories/attempts';
import { getExam } from '@/db/repositories/exams';
import { getTopic } from '@/db/repositories/topics';
import { examsQueryKeys } from '@/features/exams/examsQueryKeys';
import { loadExamSummary, type ExamSummary } from '@/features/progress/actions';
import type { QueryKey } from '@/lib/query/queryKeys';

/** The exam detail's reads and their keys: SQLite only, nothing from `src/api`, so they work offline. */

/** The exam, its topic's title and its attempts. Every key of this screen starts with this one, so one prefix marks them all. */
export const examDetailKey = (examId: string) => examsQueryKeys.detail(examId);
/** The stats and the chart: read beside the exam, but held apart so a failed scores read leaves the rest standing. */
export const examScoresKey = (examId: string) => [...examDetailKey(examId), 'scores'] as const satisfies QueryKey;
export type ExamDetailRead =
  | { kind: 'missing' }
  /** `topicTitle` is null once the topic is deleted. */
  | { kind: 'ready'; exam: Exam; topicTitle: string | null; attempts: ExamAttempt[] };

/** A read whose screen has gone stops before its next statement; the query drops its answer anyway. */
function stopIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('The screen is gone, so this read was dropped.');
}

export async function readExamDetail(examId: string, signal: AbortSignal): Promise<ExamDetailRead> {
  try {
    const database = await openDatabase();
    const exam = await getExam(database, examId);
    stopIfAborted(signal);
    if (!exam) return { kind: 'missing' };
    const [topic, attempts] = await Promise.all([exam.topicId ? getTopic(database, exam.topicId) : null, listAttemptsByExam(database, examId)]);
    return { kind: 'ready', exam, topicTitle: topic?.title ?? null, attempts };
  } catch (error) {
    if (!signal.aborted) console.warn('[reviewer] exam not read', error);
    throw error;
  }
}

export async function readExamScores(examId: string): Promise<ExamSummary> {
  try {
    return await loadExamSummary(examId);
  } catch (error) {
    console.warn('[reviewer] exam scores not read', error);
    throw error;
  }
}

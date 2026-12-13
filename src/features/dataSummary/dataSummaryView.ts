import { QUESTION_TYPES, type QuestionType } from '@/db/records';
import type { DataSummaryRead } from '@/db/repositories/dataSummaryReads';
import type { LocalDataSummary } from '@/db/repositories/localData';
import { formatTypeName } from '@/features/progress/weakSpotsText';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * 1024;

/** "120 KB" under one megabyte (never "0 KB"), "1.25 MB" from there. */
export function formatDatabaseSize(bytes: number): string {
  if (bytes >= BYTES_PER_MB) return `${(bytes / BYTES_PER_MB).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / BYTES_PER_KB))} KB`;
}

/** The numbers Settings' Data summary row shows, as "3 · 42 · 5" (topics, questions, exams). */
export function formatCountsLine({ topicCount, questionCount, examCount }: LocalDataSummary): string {
  return `${topicCount} · ${questionCount} · ${examCount}`;
}

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** What a screen reader says for that row: the labels the sighted line leaves out. */
export function describeCountsLine({ topicCount, questionCount, examCount }: LocalDataSummary): string {
  return `${countOf(topicCount, 'topic')}, ${countOf(questionCount, 'question')}, ${countOf(examCount, 'exam')}`;
}

export type QuestionTypeBar = { type: QuestionType; label: string; fraction: number; valueLabel: string };

/** One bar per question type, in the order the editor lists them: its share of all questions, and its count. */
export function describeQuestionBars(summary: Pick<DataSummaryRead, 'questionCount' | 'questionsByType'>): QuestionTypeBar[] {
  return QUESTION_TYPES.map((type) => {
    const count = summary.questionsByType[type];
    return {
      type,
      label: formatTypeName(type),
      fraction: summary.questionCount > 0 ? count / summary.questionCount : 0,
      valueLabel: String(count),
    };
  });
}

/** "12 multiple choice": the type with the most questions (the first listed on a tie). Null when there are none. */
export function describeBiggestType(summary: Pick<DataSummaryRead, 'questionCount' | 'questionsByType'>): string | null {
  if (summary.questionCount === 0) return null;
  const biggest = QUESTION_TYPES.reduce((best, type) => (summary.questionsByType[type] > summary.questionsByType[best] ? type : best));
  return `${summary.questionsByType[biggest]} ${formatTypeName(biggest).toLowerCase()}`;
}

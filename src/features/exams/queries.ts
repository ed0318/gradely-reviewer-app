import { openDatabase } from '@/db/client';
import { countChargingAttempts, findUpNextAttempt, type UpNextAttempt } from '@/db/repositories/attempts';
import { countExamsByTopic, listExamsPage, listReviewedExamsPage, type ExamListItem, type ReviewedExam } from '@/db/repositories/exams';
import { countQuestionsByTopic } from '@/db/repositories/questions';
import { findDefaultExamTopicId } from '@/db/repositories/examTopicChoiceReads';
import { listLastFinishedAtByExam } from '@/db/repositories/lastTakenReads';
import { getTopic } from '@/db/repositories/topics';

/** The reads behind the Exams tab, Home and New exam (Take and Results are in `attemptQueries.ts`): SQLite only, nothing from `src/api`, so they work offline. Keys are in `examsQueryKeys.ts`. */

const DEFAULT_PICK_WINDOW = 30;

export async function readExamsPage(page: { limit: number; offset: number }): Promise<ExamListItem[]> {
  return listExamsPage(await openDatabase(), page);
}

export async function readReviewedExams(limit: number): Promise<ReviewedExam[]> {
  return listReviewedExamsPage(await openDatabase(), { limit, offset: 0 });
}

/** Exam id to the finish time of its newest finished attempt: one grouped row each, so one read holds them all. */
export async function readLastTakenDates(): Promise<ReadonlyMap<string, number>> {
  return listLastFinishedAtByExam(await openDatabase());
}

export async function readPendingChargeCount(): Promise<number> {
  return countChargingAttempts(await openDatabase());
}

export async function readUpNext(): Promise<UpNextAttempt | null> {
  return findUpNextAttempt(await openDatabase());
}

export type ExamTopic = {
  id: string;
  title: string;
  questionCount: number;
  examCount: number;
  /** The bundled template the topic was imported from; null for the person's own topic. */
  templateId: string | null;
};

async function readExamTopic(topicId: string): Promise<ExamTopic | null> {
  const database = await openDatabase();
  const topic = await getTopic(database, topicId);
  if (!topic) return null;
  return {
    id: topic.id,
    title: topic.title,
    questionCount: await countQuestionsByTopic(database, topicId),
    examCount: await countExamsByTopic(database, topicId),
    templateId: topic.templateId,
  };
}

/**
 * The topic a new exam is made from: the one asked for, else the most recently edited one that has questions, else
 * the most recent. Null with no topics at all.
 */
export async function readExamChoice(topicId: string | undefined): Promise<ExamTopic | null> {
  const asked = topicId ? await readExamTopic(topicId) : null;
  if (asked) return asked;
  const pickId = await findDefaultExamTopicId(await openDatabase(), DEFAULT_PICK_WINDOW);
  return pickId ? readExamTopic(pickId) : null;
}

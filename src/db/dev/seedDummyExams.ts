import type { SQLiteDatabase } from 'expo-sqlite';
import { insertAttemptWithQuestions, saveAttemptAnswer } from '../repositories/attempts';
import { countExamAttempts, deleteExam, getExam, insertExamWithFirstAttempt } from '../repositories/exams';
import type { DummyExam } from './dummyExamData';

/**
 * DEV ONLY. Writes one dummy exam with its attempts, questions and answers
 * through the same repositories the app uses. An exam that is already whole
 * (all its attempts there) is left alone, so running the seed again never
 * duplicates or resets it. One left half-written by a seed that was cut short is
 * removed and written again. The caller runs each exam in its own `queueWrite`.
 * Returns true when it wrote the exam.
 */
export async function seedDummyExam(database: SQLiteDatabase, built: DummyExam): Promise<boolean> {
  if (await getExam(database, built.exam.id)) {
    if ((await countExamAttempts(database, built.exam.id)) >= built.attempts.length) return false;
    await deleteExam(database, built.exam.id);
  }
  const [first, ...later] = built.attempts;
  await insertExamWithFirstAttempt(database, built.exam, first.attempt, first.questions);
  for (const answer of first.answers) await saveAttemptAnswer(database, answer);
  for (const next of later) {
    await insertAttemptWithQuestions(database, next.attempt, next.questions);
    for (const answer of next.answers) await saveAttemptAnswer(database, answer);
  }
  return true;
}

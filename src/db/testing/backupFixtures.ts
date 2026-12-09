import type { SQLiteDatabase } from 'expo-sqlite';
import { saveBalanceCache, saveLowPointsAlertSettings, saveProfile } from '../repositories/account';
import { saveAttemptAnswer, saveAttemptNotificationId } from '../repositories/attempts';
import { insertExamWithFirstAttempt } from '../repositories/exams';
import { insertQuestion } from '../repositories/questions';
import { insertTopic, saveSectionDirection } from '../repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildOneOfEachType, buildTopic } from './fixtures';

export const FIXTURE_PROFILE = { accountId: 'owner-1', email: 'owner@example.com', firstName: 'Ana', lastName: 'Reyes', photoPath: null, placeCode: null };

/**
 * A phone with a person's work on it: one topic with a question of each type and a
 * section direction, one finished exam attempt with an answer, one scheduled attempt
 * holding a reminder id, the low-points alert set to 30 points, and a points balance.
 */
export async function seedPersonData(database: SQLiteDatabase): Promise<void> {
  await saveProfile(database, FIXTURE_PROFILE);
  await insertTopic(database, buildTopic());
  await saveSectionDirection(database, 'direction-1', 'topic-1', { questionType: 'multiple', mode: 'custom', text: 'Choose the best answer.' });
  for (const question of buildOneOfEachType()) await insertQuestion(database, question, 1_000);

  await insertExamWithFirstAttempt(
    database,
    buildExam(),
    buildAttempt({ status: 'finished', startedAt: 5_000, finishedAt: 6_000, score: 1, totalPoints: 2, elapsedSeconds: 60 }),
    buildAttemptQuestions('attempt-1'),
  );
  await saveAttemptAnswer(database, { id: 'answer-1', attemptQuestionId: 'attempt-1-q1', givenAnswer: 'Mitochondrion', isCorrect: true, isFlagged: false });

  await insertExamWithFirstAttempt(
    database,
    buildExam({ id: 'exam-2', name: 'Second quiz', createdAt: 3_000 }),
    buildAttempt({ id: 'attempt-2', examId: 'exam-2', chargeId: 'charge-2', status: 'scheduled', scheduledAt: 9_999_999_999_999, remindMinutesBefore: 10 }),
    buildAttemptQuestions('attempt-2'),
  );
  await saveAttemptNotificationId(database, 'attempt-2', 'notification-on-the-old-phone');

  await saveLowPointsAlertSettings(database, { lowPointsAlertOn: false, lowPointsThresholdUnits: 120 });
  await saveBalanceCache(database, 600, 5_000);
}

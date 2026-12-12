import { describe, expect, it } from 'vitest';
import { MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import { readSchemaVersion, runMigrations } from '../runMigrations';
import {
  completeChargedAttempt,
  countChargingAttempts,
  discardChargingAttempt,
  discardUnconfirmedAttempt,
  findChargingRetake,
  findUpNextAttempt,
  getAttempt,
  insertChargingAttempt,
  listAttemptsByExam,
  listChargingAttemptIds,
  markChargeAttempted,
  markChargeUnconfirmed,
  updatePendingChargeUnits,
} from '../repositories/attempts';
import { hasPendingCharge, readBackupTables, restoreBackupTables, type BackupContents } from '../repositories/backupRestore';
import { countExamAttempts, deleteExam, getExam, insertChargingExam, insertExamWithFirstAttempt, listReviewedExamsPage, repriceUnsentExam } from '../repositories/exams';
import { getExamProgressStats, listLatestFinishedScores } from '../repositories/progress';
import { insertTopic } from '../repositories/topics';
import { listWeakSpotsTopicMenu, listWeakSpotsWindow } from '../repositories/weakSpotsReads';
import { seedPersonData } from '../testing/backupFixtures';
import { buildAttempt, buildAttemptQuestions, buildExam, buildTopic } from '../testing/fixtures';
import { openMemoryDatabase, openMigratedMemoryDatabase, type TestDatabase } from '../testing/memoryDatabase';

const VERSION_BEFORE = 3;

async function openWithChargingExam(): Promise<TestDatabase> {
  const database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic());
  await insertChargingExam(database, buildExam(), buildAttempt({ unitsCharged: 10 }));
  return database;
}

const readChargeColumns = (database: TestDatabase, attemptId = 'attempt-1') =>
  database.getFirstAsync<{ status: string; units_charged: number; charge_attempted_at: number | null }>(
    'SELECT status, units_charged, charge_attempted_at FROM exam_attempts WHERE id = ?',
    attemptId,
  );

describe('migration 004 (charge_attempted_at, unconfirmed)', () => {
  /** A version 3 phone with a finished attempt (questions, an answer), a scheduled one and a charging retake, written with the version 3 columns only. */
  async function openVersion3Phone(): Promise<TestDatabase> {
    const database = openMemoryDatabase();
    await runMigrations(database, MIGRATIONS.filter((migration) => migration.version <= VERSION_BEFORE));
    expect(await readSchemaVersion(database)).toBe(VERSION_BEFORE);
    await insertTopic(database, buildTopic());
    await database.runAsync('INSERT INTO exams (id, topic_id, name, item_count, shuffle_questions, shuffle_choices, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', 'exam-1', 'topic-1', 'Cell biology quiz', 2, 1, 0, 2_000);
    await database.runAsync(
      `INSERT INTO exam_attempts (id, exam_id, attempt_number, charge_id, units_charged, scheduled_at, remind_minutes_before, notification_id,
                                  started_at, finished_at, score, total_points, status, source_attempt_id, only_missed, current_position, elapsed_seconds)
       VALUES ('attempt-1', 'exam-1', 1, 'charge-1', 2, NULL, NULL, NULL, 5, 9, 1, 2, 'finished', NULL, 0, 1, 60),
              ('attempt-2', 'exam-1', 2, 'charge-2', 2, 9000, 10, 'notification-2', NULL, NULL, NULL, NULL, 'scheduled', 'attempt-1', 0, 0, 0),
              ('attempt-3', 'exam-1', 3, 'charge-3', 1, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'charging', 'attempt-1', 1, 0, 0)`,
    );
    for (const question of buildAttemptQuestions()) {
      await database.runAsync('INSERT INTO attempt_questions (id, attempt_id, position, type, question, point, answer, choices) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', question.id, 'attempt-1', question.position, question.type, question.question, question.point, question.answer, question.choices === null ? null : JSON.stringify(question.choices));
    }
    await database.runAsync('INSERT INTO attempt_answers (id, attempt_question_id, given_answer, is_correct, is_flagged) VALUES (?, ?, ?, ?, ?)', 'answer-1', 'attempt-1-q1', '0', 1, 1);
    return database;
  }

  const readAll = (database: TestDatabase, table: string) => database.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table} ORDER BY id`);

  it('keeps every attempt, question and answer of an installed version 3 phone, and marks only the charging attempt as sent', async () => {
    const database = await openVersion3Phone();
    const attemptsBefore = await readAll(database, 'exam_attempts');
    const questionsBefore = await readAll(database, 'attempt_questions');
    const answersBefore = await readAll(database, 'attempt_answers');
    const startedAt = Date.now();

    await runMigrations(database, MIGRATIONS);
    const endedAt = Date.now();

    expect(await readSchemaVersion(database)).toBe(SCHEMA_VERSION);
    const attemptsAfter = await readAll(database, 'exam_attempts');
    expect(attemptsAfter.map(({ charge_attempted_at: _sentAt, ...row }) => row)).toEqual(attemptsBefore);
    expect(attemptsAfter.find((row) => row.id === 'attempt-1')?.charge_attempted_at).toBeNull();
    expect(attemptsAfter.find((row) => row.id === 'attempt-2')?.charge_attempted_at).toBeNull();
    const sentAt = attemptsAfter.find((row) => row.id === 'attempt-3')?.charge_attempted_at as number;
    expect(Number.isInteger(sentAt)).toBe(true);
    expect(sentAt).toBeGreaterThanOrEqual(startedAt - 1_000);
    expect(sentAt).toBeLessThanOrEqual(endedAt + 1_000);
    expect(await readAll(database, 'attempt_questions')).toEqual(questionsBefore);
    expect(await readAll(database, 'attempt_answers')).toEqual(answersBefore);
    // A charging attempt from before 004 replays its saved amount: it is never re-priced.
    expect(await updatePendingChargeUnits(database, 'attempt-3', 2)).toBe(false);
  });

  it('keeps the column order, the indexes and the foreign keys, cascades still work, and the work tables are gone', async () => {
    const database = await openVersion3Phone();
    await runMigrations(database, MIGRATIONS);

    const columns = (await database.getAllAsync<{ name: string }>('PRAGMA table_info(exam_attempts)')).map((column) => column.name);
    expect(columns).toEqual([
      'id', 'exam_id', 'attempt_number', 'charge_id', 'units_charged', 'scheduled_at', 'remind_minutes_before', 'notification_id', 'started_at',
      'finished_at', 'score', 'total_points', 'status', 'source_attempt_id', 'only_missed', 'current_position', 'elapsed_seconds', 'charge_attempted_at',
    ]);
    const indexes = await database.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'exam_attempts' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    expect(indexes.map((index) => index.name)).toEqual(['exam_attempts__exam_finished', 'exam_attempts__status_finished']);
    expect(await database.getAllAsync('PRAGMA foreign_key_check')).toEqual([]);
    const work = await database.getAllAsync("SELECT name FROM sqlite_master WHERE name LIKE 'migrating_%' OR name = 'migration_row_check'");
    expect(work).toEqual([]);

    await expect(database.runAsync("INSERT INTO attempt_questions (id, attempt_id, position, type, question, point) VALUES ('q-x', 'no-such-attempt', 9, 'essay', 'Why?', 1)")).rejects.toThrow(/FOREIGN KEY/);
    await database.runAsync('DELETE FROM exams');
    for (const table of ['exam_attempts', 'attempt_questions', 'attempt_answers']) {
      expect((await database.getFirstAsync<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`))?.total, table).toBe(0);
    }
  });

  it('accepts the unconfirmed status and still refuses an unknown one', async () => {
    const database = await openWithChargingExam();
    await database.runAsync("UPDATE exam_attempts SET status = 'unconfirmed' WHERE id = 'attempt-1'");
    expect((await getAttempt(database, 'attempt-1'))?.status).toBe('unconfirmed');
    await expect(database.runAsync("UPDATE exam_attempts SET status = 'nonsense' WHERE id = 'attempt-1'")).rejects.toThrow(/CHECK/);
  });

  it('refuses a negative time', async () => {
    const database = await openWithChargingExam();
    expect(() => database.raw.prepare("UPDATE exam_attempts SET charge_attempted_at = -1 WHERE id = 'attempt-1'").run()).toThrow(/CHECK/);
  });
});

describe('the attempt mapper', () => {
  it('reads and writes chargeAttemptedAt, null or a time', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'charging', chargeAttemptedAt: 7_000 }), []);
    await insertChargingAttempt(database, buildAttempt({ id: 'attempt-2', chargeId: 'charge-2' }));

    expect(await getAttempt(database, 'attempt-1')).toEqual(buildAttempt({ status: 'charging', chargeAttemptedAt: 7_000 }));
    expect((await listAttemptsByExam(database, 'exam-1')).map((attempt) => attempt.chargeAttemptedAt)).toEqual([7_000, null]);
  });
});

describe('markChargeAttempted', () => {
  it('stamps a charging attempt that was never sent', async () => {
    const database = await openWithChargingExam();
    expect(await markChargeAttempted(database, 'attempt-1', 8_000)).toBe(true);
    expect(await readChargeColumns(database)).toEqual({ status: 'charging', units_charged: 10, charge_attempted_at: 8_000 });
  });

  it('keeps the first send time on a retry', async () => {
    const database = await openWithChargingExam();
    await markChargeAttempted(database, 'attempt-1', 8_000);
    expect(await markChargeAttempted(database, 'attempt-1', 9_000)).toBe(false);
    expect((await readChargeColumns(database))?.charge_attempted_at).toBe(8_000);
  });

  it('leaves an attempt that is no longer charging, and a missing one, alone', async () => {
    const database = await openWithChargingExam();
    await completeChargedAttempt(database, 'attempt-1', buildAttemptQuestions(), 'ready');
    expect(await markChargeAttempted(database, 'attempt-1', 8_000)).toBe(false);
    expect(await readChargeColumns(database)).toEqual({ status: 'ready', units_charged: 10, charge_attempted_at: null });
    expect(await markChargeAttempted(database, 'no-such-attempt', 8_000)).toBe(false);
  });
});

describe('updatePendingChargeUnits', () => {
  it('changes the amount while the request was never sent', async () => {
    const database = await openWithChargingExam();
    expect(await updatePendingChargeUnits(database, 'attempt-1', 6)).toBe(true);
    expect(await readChargeColumns(database)).toEqual({ status: 'charging', units_charged: 6, charge_attempted_at: null });
  });

  it('refuses once the request was sent, keeping the amount the server may have seen', async () => {
    const database = await openWithChargingExam();
    await markChargeAttempted(database, 'attempt-1', 8_000);
    expect(await updatePendingChargeUnits(database, 'attempt-1', 6)).toBe(false);
    expect((await readChargeColumns(database))?.units_charged).toBe(10);
  });

  it('refuses an attempt that is no longer charging, and a missing one', async () => {
    const database = await openWithChargingExam();
    await completeChargedAttempt(database, 'attempt-1', buildAttemptQuestions(), 'ready');
    expect(await updatePendingChargeUnits(database, 'attempt-1', 6)).toBe(false);
    expect((await readChargeColumns(database))?.units_charged).toBe(10);
    expect(await updatePendingChargeUnits(database, 'no-such-attempt', 6)).toBe(false);
  });

  it('refuses a negative amount through the CHECK', async () => {
    const database = await openWithChargingExam();
    await expect(updatePendingChargeUnits(database, 'attempt-1', -1)).rejects.toThrow(/CHECK/);
  });
});

describe('backups and charge_attempted_at', () => {
  /** A phone with the usual seed plus a charging retake whose request was sent, backed up through JSON. */
  async function backUpWithSentCharge(): Promise<BackupContents> {
    const source = await openMigratedMemoryDatabase();
    await seedPersonData(source);
    await insertChargingAttempt(source, buildAttempt({ id: 'attempt-3', chargeId: 'charge-3', unitsCharged: 4 }));
    await markChargeAttempted(source, 'attempt-3', 8_000);
    return JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
  }

  it('round-trips the send time, so a restored charge never changes its amount', async () => {
    const backup = await backUpWithSentCharge();
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, backup);

    expect((await getAttempt(target, 'attempt-3'))?.chargeAttemptedAt).toBe(8_000);
    expect((await getAttempt(target, 'attempt-1'))?.chargeAttemptedAt).toBeNull();
    expect(await updatePendingChargeUnits(target, 'attempt-3', 2)).toBe(false);
  });

  it('restores a version 3 backup, which has no such column: null, except a charging attempt, marked sent at the restore time', async () => {
    const backup = await backUpWithSentCharge();
    for (const attempt of backup.tables.exam_attempts) delete attempt.charge_attempted_at;
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, { ...backup, schemaVersion: VERSION_BEFORE }, { now: 12_000 });

    const sentTimes = await target.getAllAsync<{ status: string; charge_attempted_at: number | null }>('SELECT status, charge_attempted_at FROM exam_attempts');
    expect(sentTimes).toHaveLength(3);
    for (const row of sentTimes) expect(row.charge_attempted_at).toBe(row.status === 'charging' ? 12_000 : null);
  });

  it('writes the column into a new backup', async () => {
    const backup = await backUpWithSentCharge();
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION);
    expect(backup.tables.exam_attempts.find((attempt) => attempt.id === 'attempt-3')).toMatchObject({ status: 'charging', charge_attempted_at: 8_000 });
  });
});

describe('markChargeUnconfirmed', () => {
  it('ends a charging attempt as unconfirmed, keeping its amount and send time', async () => {
    const database = await openWithChargingExam();
    await markChargeAttempted(database, 'attempt-1', 8_000);
    expect(await markChargeUnconfirmed(database, 'attempt-1')).toBe(true);
    expect(await readChargeColumns(database)).toEqual({ status: 'unconfirmed', units_charged: 10, charge_attempted_at: 8_000 });
  });

  it('leaves an attempt that is not charging, an unconfirmed one again, and a missing one alone', async () => {
    const database = await openWithChargingExam();
    await markChargeUnconfirmed(database, 'attempt-1');
    expect(await markChargeUnconfirmed(database, 'attempt-1')).toBe(false);
    await insertChargingAttempt(database, buildAttempt({ id: 'attempt-2', chargeId: 'charge-2' }));
    await completeChargedAttempt(database, 'attempt-2', buildAttemptQuestions('attempt-2'), 'ready');
    expect(await markChargeUnconfirmed(database, 'attempt-2')).toBe(false);
    expect((await getAttempt(database, 'attempt-2'))?.status).toBe('ready');
    expect(await markChargeUnconfirmed(database, 'no-such-attempt')).toBe(false);
  });

  it('is terminal: never settled, sent, re-priced, completed or reused for a retake', async () => {
    const database = await openWithChargingExam();
    await database.runAsync("UPDATE exam_attempts SET source_attempt_id = 'attempt-0' WHERE id = 'attempt-1'");
    await markChargeUnconfirmed(database, 'attempt-1');

    expect(await listChargingAttemptIds(database)).toEqual([]);
    expect(await countChargingAttempts(database)).toBe(0);
    expect(await hasPendingCharge(database)).toBe(false);
    expect(await markChargeAttempted(database, 'attempt-1', 8_000)).toBe(false);
    expect(await updatePendingChargeUnits(database, 'attempt-1', 6)).toBe(false);
    expect(await repriceUnsentExam(database, 'attempt-1', 'exam-1', 6, 6)).toBe(false);
    expect(await completeChargedAttempt(database, 'attempt-1', buildAttemptQuestions(), 'ready')).toBe(false);
    expect(await findChargingRetake(database, 'exam-1', 'attempt-0', false)).toBeNull();
    expect(await readChargeColumns(database)).toEqual({ status: 'unconfirmed', units_charged: 10, charge_attempted_at: null });
  });
});

describe('deleting an unconfirmed attempt', () => {
  async function openWithUnconfirmedRetake(): Promise<TestDatabase> {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'finished', finishedAt: 6_000, score: 1, totalPoints: 2 }), buildAttemptQuestions());
    await insertChargingAttempt(database, buildAttempt({ id: 'attempt-2', chargeId: 'charge-2' }));
    await markChargeUnconfirmed(database, 'attempt-2');
    return database;
  }

  it('discardChargingAttempt leaves it alone, so a late refusal cannot erase it', async () => {
    const database = await openWithUnconfirmedRetake();
    expect(await discardChargingAttempt(database, 'attempt-2')).toBe(false);
    expect((await getAttempt(database, 'attempt-2'))?.status).toBe('unconfirmed');
  });

  it('discardUnconfirmedAttempt deletes a retake and keeps the exam and its other attempts', async () => {
    const database = await openWithUnconfirmedRetake();
    expect(await discardUnconfirmedAttempt(database, 'attempt-1')).toBe(false);
    expect(await discardUnconfirmedAttempt(database, 'attempt-2')).toBe(true);
    expect((await listAttemptsByExam(database, 'exam-1')).map((attempt) => attempt.id)).toEqual(['attempt-1']);
  });

  it('discardUnconfirmedAttempt takes the exam too when it was the only attempt', async () => {
    const database = await openWithChargingExam();
    await markChargeUnconfirmed(database, 'attempt-1');
    expect(await discardUnconfirmedAttempt(database, 'attempt-1')).toBe(true);
    expect(await getExam(database, 'exam-1')).toBeNull();
  });

  it('deleteExam removes the exam with it', async () => {
    const database = await openWithUnconfirmedRetake();
    expect(await deleteExam(database, 'exam-1')).toBe(true);
    expect(await getAttempt(database, 'attempt-2')).toBeNull();
  });
});

describe('status-filtered reads and an unconfirmed attempt', () => {
  it('scores, progress, reviewed exams, up next and the delete count leave it out', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'finished', finishedAt: 6_000, score: 1, totalPoints: 2 }), buildAttemptQuestions());
    await insertChargingAttempt(database, buildAttempt({ id: 'attempt-2', chargeId: 'charge-2' }));
    await markChargeUnconfirmed(database, 'attempt-2');

    expect(await countExamAttempts(database, 'exam-1')).toBe(1);
    expect((await listWeakSpotsWindow(database, null, 10)).map((attempt) => attempt.id)).toEqual(['attempt-1']);
    expect(await findUpNextAttempt(database)).toBeNull();
    expect((await listWeakSpotsTopicMenu(database)).allCount).toBe(1);
    expect(await getExamProgressStats(database, 'exam-1')).toEqual({ tries: 1, bestFraction: 0.5, averageFraction: 0.5 });
    expect(await listLatestFinishedScores(database, 'exam-1', 10)).toHaveLength(1);
    expect((await listReviewedExamsPage(database, { limit: 10, offset: 0 })).map((exam) => [exam.lastAttemptId, exam.finishedAttemptCount])).toEqual([['attempt-1', 1]]);
  });
});

describe('backups and unconfirmed attempts', () => {
  async function backUpWithUnconfirmed(): Promise<BackupContents> {
    const source = await openMigratedMemoryDatabase();
    await seedPersonData(source);
    await insertChargingAttempt(source, buildAttempt({ id: 'attempt-3', chargeId: 'charge-3', unitsCharged: 4 }));
    await markChargeAttempted(source, 'attempt-3', 8_000);
    await markChargeUnconfirmed(source, 'attempt-3');
    return JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
  }

  it('round-trips an unconfirmed attempt with its send time', async () => {
    const backup = await backUpWithUnconfirmed();
    expect(backup.tables.exam_attempts.find((attempt) => attempt.id === 'attempt-3')).toMatchObject({ status: 'unconfirmed', charge_attempted_at: 8_000 });
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, backup, { now: 12_000 });

    expect(await getAttempt(target, 'attempt-3')).toMatchObject({ status: 'unconfirmed', unitsCharged: 4, chargeAttemptedAt: 8_000 });
    expect(await hasPendingCharge(target)).toBe(false);
  });

  it('is not blocked by an unconfirmed attempt on this phone, and replaces it', async () => {
    const target = await openWithChargingExam();
    await markChargeUnconfirmed(target, 'attempt-1');
    const backup = await backUpWithUnconfirmed();

    await expect(restoreBackupTables(target, backup)).resolves.toMatchObject({ exam_attempts: 3 });
    expect((await target.getAllAsync<{ id: string }>('SELECT id FROM exam_attempts ORDER BY id')).map((row) => row.id)).toEqual(['attempt-1', 'attempt-2', 'attempt-3']);
    expect((await getAttempt(target, 'attempt-1'))?.status).toBe('finished');
  });
});

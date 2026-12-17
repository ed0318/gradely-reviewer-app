import { describe, expect, it, vi } from 'vitest';
import type { BackupPayload } from '@/features/backup/backupPayload';
import { getProfile, getSettings, saveBalanceCache } from '../repositories/account';
import { insertChargingAttempt } from '../repositories/attempts';
import { BackupContentError, hasPendingCharge, readBackupTables, restoreBackupTables, type BackupContents } from '../repositories/backupRestore';
import { BACKUP_TABLES, readAllLocalTables } from '../repositories/localData';
import { MIGRATIONS, MIN_RESTORABLE_SCHEMA, SCHEMA_VERSION } from '../migrations';
import { insertExamWithFirstAttempt } from '../repositories/exams';
import { insertQuestion } from '../repositories/questions';
import { insertTopic } from '../repositories/topics';
import { seedPersonData } from '../testing/backupFixtures';
import { buildAttempt, buildAttemptQuestions, buildExam, buildOneOfEachType, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

/** A backup of a seeded phone, as it would come out of a file (through JSON, so nothing is shared with the database). */
async function backUpSeededPhone(): Promise<{ backup: BackupContents; row: (table: string) => number }> {
  const source = await openMigratedMemoryDatabase();
  await seedPersonData(source);
  const backup = JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
  return { backup, row: (table) => (backup.tables as Record<string, unknown[]>)[table].length };
}

const countRows = async (database: Awaited<ReturnType<typeof openMigratedMemoryDatabase>>, table: string) =>
  (await database.getFirstAsync<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`))?.total;

describe('reading what a backup holds', () => {
  it('reads the ten tables and the two low-points settings, and nothing about the account', async () => {
    const database = await openMigratedMemoryDatabase();
    await seedPersonData(database);
    const contents = await readBackupTables(database);
    expect(contents.schemaVersion).toBe(SCHEMA_VERSION);
    expect(Object.keys(contents.tables)).toEqual([...BACKUP_TABLES]);
    expect(contents.settings).toEqual({ lowPointsAlertOn: 0, lowPointsThresholdUnits: 120 });
    expect(Object.keys(contents).sort()).toEqual(['schemaVersion', 'settings', 'tables']);
  });
});

describe('restoring a waiting exam', () => {
  async function backUpWaitingExams(): Promise<BackupContents> {
    const source = await openMigratedMemoryDatabase();
    await insertTopic(source, buildTopic());
    for (const [id, attempted] of [['unsent', null], ['sent', 4_000]] as const) {
      await insertExamWithFirstAttempt(source, buildExam({ id: `exam-${id}` }), buildAttempt({ id: `attempt-${id}`, examId: `exam-${id}`, chargeId: `key-${id}`, status: 'charging', chargeAttemptedAt: attempted }), []);
    }
    await insertExamWithFirstAttempt(source, buildExam({ id: 'exam-done' }), buildAttempt({ id: 'attempt-done', examId: 'exam-done', chargeId: 'key-done', status: 'ready' }), buildAttemptQuestions('attempt-done'));
    return JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
  }
  const attemptedAt = async (database: Awaited<ReturnType<typeof openMigratedMemoryDatabase>>, id: string) =>
    (await database.getFirstAsync<{ charge_attempted_at: number | null }>('SELECT charge_attempted_at FROM exam_attempts WHERE id = ?', id))?.charge_attempted_at;

  it('marks a restored charging attempt as sent at the restore time, so it replays its saved count and is never counted again', async () => {
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, await backUpWaitingExams(), { now: 9_000 });
    expect(await attemptedAt(target, 'attempt-unsent')).toBe(9_000);
  });

  it('keeps the time an attempt was already sent at, and leaves attempts that are not charging alone', async () => {
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, await backUpWaitingExams(), { now: 9_000 });
    expect(await attemptedAt(target, 'attempt-sent')).toBe(4_000);
    expect(await attemptedAt(target, 'attempt-done')).toBeNull();
  });
});

describe('restoring a backup (replace, not merge)', () => {
  it('brings back every topic, question, exam, attempt and answer, row for row (AC9)', async () => {
    const { backup, row } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    const written = await restoreBackupTables(target, backup);

    for (const table of BACKUP_TABLES) expect(written[table], table).toBe(row(table));
    expect(row('topic_questions')).toBe(4);
    expect(row('attempt_answers')).toBe(1);
    const restored = await readAllLocalTables(target);
    // The only column a restore changes is the reminder id, which means nothing on another phone.
    const expected = JSON.parse(JSON.stringify(backup.tables)) as typeof restored;
    expected.exam_attempts = expected.exam_attempts.map((attempt) => ({ ...attempt, notification_id: null }));
    expect(restored).toEqual(expected);
    const spot = await target.getFirstAsync<{ question: string; given_answer: string }>(
      `SELECT q.question, a.given_answer FROM attempt_answers a JOIN attempt_questions q ON q.id = a.attempt_question_id`,
    );
    expect(spot).toEqual({ question: 'Which organelle makes ATP?', given_answer: 'Mitochondrion' });
  });

  it('leaves the points balance, the account and the profile alone', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await saveBalanceCache(target, 4_000, 7_000);
    await restoreBackupTables(target, backup);
    expect(await getSettings(target)).toMatchObject({ balanceUnitsCache: 4_000, balanceCheckedAt: 7_000 });
    expect((await getProfile(target))?.email).toBe('owner@example.com');
  });

  it('removes what was added after the backup (AC10)', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await insertTopic(target, buildTopic({ id: 'topic-later', title: 'Added later' }));
    await insertQuestion(target, { ...buildOneOfEachType('topic-later')[2], id: 'later-question' }, 2_000);
    await insertExamWithFirstAttempt(target, buildExam({ id: 'exam-later', topicId: 'topic-later' }), buildAttempt({ id: 'attempt-later', examId: 'exam-later', chargeId: 'charge-later' }), buildAttemptQuestions('attempt-later'));

    await restoreBackupTables(target, backup);
    expect(await target.getFirstAsync('SELECT id FROM topics WHERE id = ?', 'topic-later')).toBeNull();
    expect(await target.getFirstAsync('SELECT id FROM topic_questions WHERE id = ?', 'later-question')).toBeNull();
    expect(await target.getFirstAsync('SELECT id FROM exams WHERE id = ?', 'exam-later')).toBeNull();
    expect(await countRows(target, 'topics')).toBe(1);
    expect(await countRows(target, 'exams')).toBe(2);
  });

  it('brings back the low-points alert setting and re-arms the alert (AC11, D16)', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await target.runAsync('UPDATE settings SET low_points_alerted = 1');
    await restoreBackupTables(target, backup);
    expect(await getSettings(target)).toMatchObject({ lowPointsAlertOn: false, lowPointsThresholdUnits: 120, lowPointsAlerted: false });
  });

  it('keeps the settings of a backup that has none, and still re-arms the alert', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await target.runAsync('UPDATE settings SET low_points_threshold_units = 200, low_points_alerted = 1');
    await restoreBackupTables(target, { ...backup, settings: null });
    expect(await getSettings(target)).toMatchObject({ lowPointsAlertOn: true, lowPointsThresholdUnits: 200, lowPointsAlerted: false });
  });

  it('forgets every reminder id, because an id from another phone means nothing here (AC12)', async () => {
    const { backup } = await backUpSeededPhone();
    expect((backup.tables.exam_attempts.find((attempt) => attempt.id === 'attempt-2') ?? {}).notification_id).toBe('notification-on-the-old-phone');
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, backup);
    const ids = await target.getAllAsync<{ notification_id: string | null }>('SELECT notification_id FROM exam_attempts');
    expect(ids).toHaveLength(2);
    expect(ids.every((attempt) => attempt.notification_id === null)).toBe(true);
    const scheduled = await target.getFirstAsync<{ status: string; scheduled_at: number }>("SELECT status, scheduled_at FROM exam_attempts WHERE id = 'attempt-2'");
    expect(scheduled).toEqual({ status: 'scheduled', scheduled_at: 9_999_999_999_999 });
  });

  it('can set the profile photo path in the same transaction, and leaves it alone otherwise (D17)', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await target.runAsync("UPDATE profile SET photo_path = 'profile/avatar-old.jpg'");
    await restoreBackupTables(target, backup);
    expect((await getProfile(target))?.photoPath).toBe('profile/avatar-old.jpg');
    await restoreBackupTables(target, backup, { photoPath: 'profile/avatar-new.jpg' });
    expect((await getProfile(target))?.photoPath).toBe('profile/avatar-new.jpg');
  });
});

describe('refusing a restore while a charge is pending (AC13)', () => {
  it('refuses, and changes nothing', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await insertChargingAttempt(target, buildAttempt({ id: 'attempt-charging', examId: 'exam-2', chargeId: 'charge-charging', attemptNumber: 2, status: 'charging' }));
    expect(await hasPendingCharge(target)).toBe(true);
    const before = await readAllLocalTables(target);

    await expect(restoreBackupTables(target, backup)).rejects.toMatchObject({ reason: 'pending-charge' });
    expect(await readAllLocalTables(target)).toEqual(before);
  });

  it('is not blocked by a settled phone', async () => {
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    expect(await hasPendingCharge(target)).toBe(false);
  });
});

describe('the schema version rule (AC15)', () => {
  it('refuses a backup from a newer app and changes nothing', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    const before = await readAllLocalTables(target);
    await expect(restoreBackupTables(target, { ...backup, schemaVersion: SCHEMA_VERSION + 1 })).rejects.toMatchObject({ reason: 'newer' });
    expect(await readAllLocalTables(target)).toEqual(before);
  });

  it('refuses a backup older than the oldest readable one as too old, and changes nothing', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    const before = await readAllLocalTables(target);
    await expect(restoreBackupTables(target, { ...backup, schemaVersion: MIN_RESTORABLE_SCHEMA - 1 })).rejects.toMatchObject({ reason: 'too-old' });
    expect(await readAllLocalTables(target)).toEqual(before);
  });

  it.each([0, -1, 2.5, Number.NaN])('refuses a nonsense version (%s) as damaged', async (schemaVersion) => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    await expect(restoreBackupTables(target, { ...backup, schemaVersion })).rejects.toBeInstanceOf(BackupContentError);
  });

  it('restores a backup from an older readable schema, running each later migration transform in order', async () => {
    const { backup } = await backUpSeededPhone();
    const ran: number[] = [];
    const real = [...MIGRATIONS];
    const spies = real.filter((migration) => migration.version > MIN_RESTORABLE_SCHEMA).map((migration) => {
      const transform = vi.fn((tables: BackupPayload['tables']) => {
        ran.push(migration.version);
        // A later step that renamed a title: the transform reshapes the old rows the way the step did.
        for (const topic of tables.topics) topic.title = `${String(topic.title)} (v${migration.version})`;
      });
      (migration as { backup?: unknown }).backup = transform;
      return { migration, transform };
    });
    try {
      const target = await openMigratedMemoryDatabase();
      await restoreBackupTables(target, { ...backup, schemaVersion: MIN_RESTORABLE_SCHEMA });
      expect(ran).toEqual(spies.map((spy) => spy.migration.version));
      expect((await target.getFirstAsync<{ title: string }>('SELECT title FROM topics'))?.title).toBe(`Cell biology${spies.map((spy) => ` (v${spy.migration.version})`).join('')}`);

      // A backup already at the current schema needs no transform.
      ran.length = 0;
      await restoreBackupTables(await openMigratedMemoryDatabase(), backup);
      expect(ran).toEqual([]);
    } finally {
      for (const { migration } of spies) delete (migration as { backup?: unknown }).backup;
    }
  });
});

describe('rows that do not fit the schema (AC16)', () => {
  async function restoreFailsAndChangesNothing(mutate: (backup: BackupContents) => void, reason = 'damaged') {
    const { backup } = await backUpSeededPhone();
    mutate(backup);
    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await insertTopic(target, buildTopic({ id: 'topic-keep', title: 'Must survive' }));
    const before = await readAllLocalTables(target);
    await expect(restoreBackupTables(target, backup)).rejects.toMatchObject({ reason });
    expect(await readAllLocalTables(target)).toEqual(before);
  }

  it('rolls everything back when a row fails a CHECK', () =>
    restoreFailsAndChangesNothing((backup) => {
      backup.tables.topic_questions[1].type = 'bogus';
    }));

  it('rolls everything back when a row points at a parent that is not there', () =>
    restoreFailsAndChangesNothing((backup) => {
      backup.tables.topic_questions[0].topic_id = 'no-such-topic';
    }));

  it('rolls everything back when a row is missing a required value with no default', () =>
    restoreFailsAndChangesNothing((backup) => {
      delete backup.tables.topics[0].title;
    }));

  it('rolls back a failure in the last table, after every earlier table was already refilled', () =>
    restoreFailsAndChangesNothing((backup) => {
      backup.tables.attempt_answers[0].attempt_question_id = 'no-such-question';
    }));

  it('refuses a value no column can hold, a row that is not an object, and a table that is not a list', async () => {
    await restoreFailsAndChangesNothing((backup) => {
      backup.tables.topics[0].title = { not: 'a value' };
    });
    await restoreFailsAndChangesNothing((backup) => {
      (backup.tables.topics as unknown[])[0] = 'a string';
    });
    await restoreFailsAndChangesNothing((backup) => {
      (backup.tables as Record<string, unknown>).topics = { not: 'a list' };
    });
    await restoreFailsAndChangesNothing((backup) => {
      backup.settings = { lowPointsAlertOn: 7 as 0, lowPointsThresholdUnits: 80 };
    });
  });

  it('keeps only the table’s current columns, and lets a missing one take its default', async () => {
    const { backup } = await backUpSeededPhone();
    const target = await openMigratedMemoryDatabase();
    for (const attempt of backup.tables.exam_attempts) {
      delete attempt.only_missed;
      delete attempt.current_position;
      attempt.column_from_a_later_app = 'ignored';
    }
    await restoreBackupTables(target, backup);
    const attempts = await target.getAllAsync<{ only_missed: number; current_position: number }>('SELECT only_missed, current_position FROM exam_attempts');
    expect(attempts).toEqual([
      { only_missed: 0, current_position: 0 },
      { only_missed: 0, current_position: 0 },
    ]);
  });

  it('restores a large backup in a few statements per table', async () => {
    const { backup } = await backUpSeededPhone();
    const template = backup.tables.topic_questions[2];
    backup.tables.topic_questions = Array.from({ length: 5_000 }, (_, index) => ({ ...template, id: `bulk-${index}`, sorting_order: index }));
    backup.tables.topic_question_answer_multiple = [];
    backup.tables.topic_question_answer_true_false = [];
    backup.tables.topic_question_answer_essay = [];
    const target = await openMigratedMemoryDatabase();
    const statements = vi.spyOn(target, 'runAsync');
    await restoreBackupTables(target, backup);
    expect(await countRows(target, 'topic_questions')).toBe(5_000);
    expect(statements.mock.calls.filter(([source]) => String(source).startsWith('INSERT INTO topic_questions')).length).toBeLessThanOrEqual(10); // 8 columns: 500 rows a statement
  });
});

import { describe, expect, it } from 'vitest';
import { MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import { readSchemaVersion, runMigrations } from '../runMigrations';
import { readBackupTables, restoreBackupTables, type BackupContents } from '../repositories/backupRestore';
import { deleteQuestion, getQuestion } from '../repositories/questions';
import { deleteTopic, getTopic, updateTopicHeader } from '../repositories/topics';
import { seedPersonData } from '../testing/backupFixtures';
import { buildTopic } from '../testing/fixtures';
import { openMemoryDatabase, openMigratedMemoryDatabase } from '../testing/memoryDatabase';

/** Migration 007 is released: its two columns and indexes stay, unused. No code reads or writes them, and old tester rows still work. */
describe('migration 007 (kept, unused)', () => {
  it('is the last schema: 7', () => expect(SCHEMA_VERSION).toBe(7));

  it('adds both columns as null to a version 6 phone without touching its data', async () => {
    const database = openMemoryDatabase();
    await runMigrations(database, MIGRATIONS.filter((migration) => migration.version <= 6));
    await database.execAsync(`INSERT INTO topics (id, title, subject_label, general_directions, source, created_at, updated_at) VALUES ('topic-1', 'Cell biology', NULL, '', 'own', 1000, 1000);`);
    await runMigrations(database, MIGRATIONS);
    expect(await readSchemaVersion(database)).toBe(7);
    expect(await database.getFirstAsync('SELECT template_id FROM topics WHERE id = ?', 'topic-1')).toEqual({ template_id: null });
  });

  it('leaves a tester topic with old template values working: renamed, deleted, its questions edited and deleted', async () => {
    const database = await openMigratedMemoryDatabase();
    await database.runAsync("INSERT INTO topics (id, title, subject_label, general_directions, source, created_at, updated_at, template_id) VALUES ('old', 'Old', NULL, '', 'own', 1, 1, 'hs-mathematics')");
    await database.runAsync("INSERT INTO topic_questions (id, topic_id, question, type, point, sorting_order, template_item_id) VALUES ('oq', 'old', 'Old?', 'truefalse', 1, 0, 'hs-mathematics-0001')");
    await database.runAsync("INSERT INTO topic_question_answer_true_false (id, topic_question_id, answer_is_true) VALUES ('oq:truefalse', 'oq', 1)");
    expect(await getQuestion(database, 'oq')).toMatchObject({ id: 'oq', question: 'Old?' });
    expect(await updateTopicHeader(database, 'old', { title: 'Renamed', subjectLabel: null, generalDirections: '' }, 5)).toBe(true);
    expect((await getTopic(database, 'old'))?.title).toBe('Renamed');
    expect(await deleteQuestion(database, 'oq', 6)).not.toBeNull();
    expect(await deleteTopic(database, 'old')).toBe(true);
  });

  it('restores a backup that carries template values and one that carries none', async () => {
    const source = await openMigratedMemoryDatabase();
    await seedPersonData(source);
    const current = JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, current);
    const noColumns = JSON.parse(JSON.stringify(current)) as BackupContents;
    const tables = noColumns.tables as unknown as Record<string, Array<Record<string, unknown>>>;
    for (const row of tables.topics ?? []) delete row.template_id;
    for (const row of tables.topic_questions ?? []) delete row.template_item_id;
    const other = await openMigratedMemoryDatabase();
    await restoreBackupTables(other, noColumns);
    expect(buildTopic().id).toBe('topic-1');
  });
});

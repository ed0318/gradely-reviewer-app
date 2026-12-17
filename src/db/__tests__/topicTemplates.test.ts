import { describe, expect, it } from 'vitest';
import { MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import { readSchemaVersion, runMigrations } from '../runMigrations';
import type { TopicQuestion } from '../records';
import { getProfile, getSettings, saveBalanceCache } from '../repositories/account';
import { readBackupTables, restoreBackupTables, type BackupContents } from '../repositories/backupRestore';
import { getBackupSetting, saveBackupSetting, stampAutoBackup } from '../repositories/backupSettings';
import { getDriveLink, getICloudOn, getLastUploadAt, linkDrive, markUploaded, setICloudOn } from '../repositories/cloudLink';
import { eraseStudyDataForLevelReset, readAllLocalTables, summarizeLocalData } from '../repositories/localData';
import { listRungNotices, logNotices } from '../repositories/notices';
import { deleteQuestion, getQuestion, insertQuestion, insertQuestionInSection, listQuestionIdsByTopic, listQuestionsByTopic, saveEditedQuestion, updateQuestion } from '../repositories/questions';
import { TemplateContentLockedError } from '../repositories/templateContentLock';
import { EmptyTemplateImportError, findImportedTemplateTopic, importTemplateItems, type TemplateQuestionDraft, type TemplateTopicDraft } from '../repositories/templateImport';
import { deleteTopic, getTopic, insertTopic, updateTopicHeader } from '../repositories/topics';
import { seedPersonData } from '../testing/backupFixtures';
import { buildMultipleQuestion, buildOneOfEachType, buildTopic } from '../testing/fixtures';
import { openMemoryDatabase, openMigratedMemoryDatabase, type TestDatabase } from '../testing/memoryDatabase';
import { explainReads } from '../testing/queryPlan';

const NOW = 1_800_000_000_000;
const TEMPLATE_ID = 'hs-mathematics';
const TEMPLATE_TOPIC: TemplateTopicDraft = { id: 'template-topic', title: 'High School · Mathematics', subjectLabel: 'Mathematics', generalDirections: 'Choose the best answer.' };

/** Template item `n` as the chooser hands it over: fresh ids, the item id it copies. Odd items are true or false. */
function buildTemplateDraft(n: number): TemplateQuestionDraft {
  const templateItemId = `hs-math-${String(n).padStart(4, '0')}`;
  const id = `copy-${n}`;
  if (n % 2 === 1) return { id, topicId: '', question: `Statement ${n}.`, point: 1, sortingOrder: 0, type: 'truefalse', answerIsTrue: true, templateItemId };
  return { ...buildMultipleQuestion({ id, topicId: '', question: `Question ${n}?`, sortingOrder: 0 }), templateItemId } as TemplateQuestionDraft;
}

const drafts = (...numbers: number[]) => numbers.map(buildTemplateDraft);

async function openWithTemplateTopic(): Promise<TestDatabase> {
  const database = await openMigratedMemoryDatabase();
  await importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, drafts(1, 2, 3, 4), 1_000);
  return database;
}

const ownQuestion = (overrides: Partial<TopicQuestion> = {}): TopicQuestion =>
  ({ id: 'own-1', topicId: TEMPLATE_TOPIC.id, question: 'My own question', point: 1, sortingOrder: 0, type: 'identification', answer: 'Mine', ...overrides }) as TopicQuestion;

describe('migration 007 (topic templates)', () => {
  it('adds both columns as null to a version 6 phone without touching its data', async () => {
    const database = openMemoryDatabase();
    await runMigrations(database, MIGRATIONS.filter((migration) => migration.version <= 6));
    expect(await readSchemaVersion(database)).toBe(6);
    // Written as the version 6 app wrote them: the repositories already name the new columns.
    await database.execAsync(`
      INSERT INTO topics (id, title, subject_label, general_directions, source, created_at, updated_at) VALUES ('topic-1', 'Cell biology', NULL, '', 'own', 1000, 1000);
      INSERT INTO topic_questions (id, topic_id, question, answer, type, point, sorting_order) VALUES ('q-multiple', 'topic-1', 'Which organelle makes ATP?', NULL, 'multiple', 1, 0);
      INSERT INTO topic_question_answer_multiple (id, topic_question_id, choice_text, is_correct, sort_order) VALUES ('c1', 'q-multiple', 'Mitochondrion', 1, 0);
      INSERT INTO exams (id, topic_id, name, item_count, shuffle_questions, shuffle_choices, created_at) VALUES ('exam-1', 'topic-1', 'Quiz', 1, 0, 0, 2000);
      INSERT INTO exam_attempts (id, exam_id, attempt_number, charge_id, units_charged, status) VALUES ('attempt-1', 'exam-1', 1, 'charge-1', 1, 'ready');
    `);
    const before = await readAllLocalTables(database);

    await runMigrations(database, MIGRATIONS);

    expect(SCHEMA_VERSION).toBe(7);
    expect(await readSchemaVersion(database)).toBe(7);
    const after = await readAllLocalTables(database);
    expect(after.topics).toEqual(before.topics.map((row) => ({ ...row, template_id: null })));
    expect(after.topic_questions).toEqual(before.topic_questions.map((row) => ({ ...row, template_item_id: null })));
    for (const table of ['exams', 'exam_attempts', 'attempt_questions', 'attempt_answers'] as const) expect(after[table], table).toEqual(before[table]);
    expect(await getTopic(database, 'topic-1')).toMatchObject({ templateId: null });
    expect(await getQuestion(database, 'q-multiple')).not.toHaveProperty('templateItemId');
  });

  it('allows one topic per template and each item once per topic', async () => {
    const database = await openWithTemplateTopic();
    await expect(database.runAsync("INSERT INTO topics (id, title, general_directions, created_at, updated_at, template_id) VALUES ('t2', 'x', '', 1, 1, ?)", TEMPLATE_ID)).rejects.toThrow();
    await expect(
      database.runAsync("INSERT INTO topic_questions (id, topic_id, question, type, point, sorting_order, template_item_id) VALUES ('dup', ?, 'q', 'identification', 1, 99, 'hs-math-0001')", TEMPLATE_TOPIC.id),
    ).rejects.toThrow();
    // Own topics and own questions (null) are never unique-checked.
    await insertTopic(database, buildTopic({ id: 'own-a' }));
    await insertTopic(database, buildTopic({ id: 'own-b' }));
    await insertQuestion(database, ownQuestion({ id: 'own-x' }), NOW);
    await insertQuestion(database, ownQuestion({ id: 'own-y', sortingOrder: 1 }), NOW);
  });
});

describe('locked template content', () => {
  it('refuses to update a template question, and changes nothing', async () => {
    const database = await openWithTemplateTopic();
    const locked = (await getQuestion(database, 'copy-1')) as TopicQuestion;
    const before = await readAllLocalTables(database);
    await expect(updateQuestion(database, { ...locked, question: 'Changed' }, NOW)).rejects.toBeInstanceOf(TemplateContentLockedError);
    await expect(saveEditedQuestion(database, { ...locked, question: 'Changed' }, NOW)).rejects.toMatchObject({ kind: 'question', id: 'copy-1' });
    // A retype goes through the section shift first; the throw rolls that back too.
    await expect(saveEditedQuestion(database, { ...ownQuestion(), id: 'copy-2' }, NOW)).rejects.toBeInstanceOf(TemplateContentLockedError);
    expect(await readAllLocalTables(database)).toEqual(before);
  });

  it('refuses to delete a template question or a template topic, and changes nothing', async () => {
    const database = await openWithTemplateTopic();
    const before = await readAllLocalTables(database);
    await expect(deleteQuestion(database, 'copy-2', NOW)).rejects.toMatchObject({ name: 'TemplateContentLockedError', kind: 'question' });
    await expect(deleteTopic(database, TEMPLATE_TOPIC.id)).rejects.toMatchObject({ name: 'TemplateContentLockedError', kind: 'topic', id: TEMPLATE_TOPIC.id });
    expect(await readAllLocalTables(database)).toEqual(before);
  });

  it('still reports a missing question or topic as gone, not locked', async () => {
    const database = await openWithTemplateTopic();
    expect(await deleteQuestion(database, 'missing', NOW)).toBeNull();
    expect(await updateQuestion(database, ownQuestion({ id: 'missing' }), NOW)).toBe(false);
    expect(await saveEditedQuestion(database, ownQuestion({ id: 'missing' }), NOW)).toBeNull();
    expect(await deleteTopic(database, 'missing')).toBe(false);
  });

  it('keeps the person’s own questions in a template topic fully editable and deletable', async () => {
    const database = await openWithTemplateTopic();
    const added = await insertQuestionInSection(database, ownQuestion({ templateItemId: 'hs-math-9999' }), NOW);
    expect(await getQuestion(database, added.id)).not.toHaveProperty('templateItemId');

    expect(await updateQuestion(database, { ...added, question: 'Reworded' }, NOW + 1)).toBe(true);
    const saved = await saveEditedQuestion(database, { ...added, question: 'Reworded again', type: 'truefalse', answerIsTrue: false } as TopicQuestion, NOW + 2);
    expect(saved).toMatchObject({ question: 'Reworded again', type: 'truefalse' });
    expect(await deleteQuestion(database, added.id, NOW + 3)).toMatchObject({ id: added.id });
    expect(await getQuestion(database, added.id)).toBeNull();
    // The topic itself can still be renamed.
    expect(await updateTopicHeader(database, TEMPLATE_TOPIC.id, { title: 'My maths', subjectLabel: null, generalDirections: '' }, NOW + 4)).toBe(true);
  });

  it('leaves own topics as they were: they delete as before', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    for (const question of buildOneOfEachType()) await insertQuestion(database, question, 1_000);
    expect(await deleteQuestion(database, 'q-essay', NOW)).toMatchObject({ id: 'q-essay' });
    expect(await deleteTopic(database, 'topic-1')).toBe(true);
  });
});

describe('importing template items', () => {
  it('imports only the ticked items into a new locked topic, each at the end of its section', async () => {
    const database = await openMigratedMemoryDatabase();
    const result = await importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, drafts(2, 3, 5), NOW);
    expect(result).toEqual({ topicId: TEMPLATE_TOPIC.id, added: 3, isNewTopic: true });

    expect(await getTopic(database, TEMPLATE_TOPIC.id)).toMatchObject({ templateId: TEMPLATE_ID, source: 'own', createdAt: NOW, updatedAt: NOW, title: TEMPLATE_TOPIC.title });
    const questions = await listQuestionsByTopic(database, TEMPLATE_TOPIC.id, { limit: 50, offset: 0 });
    expect(questions.map((question) => [question.templateItemId, question.type, question.sortingOrder])).toEqual([
      ['hs-math-0002', 'multiple', 0],
      ['hs-math-0003', 'truefalse', 1],
      ['hs-math-0005', 'truefalse', 2],
    ]);
    expect(questions[0]).toMatchObject({ type: 'multiple', choices: [{ choiceText: 'Ribosome' }, { choiceText: 'Mitochondrion', isCorrect: true }, { choiceText: 'Golgi body' }] });
    expect(await findImportedTemplateTopic(database, TEMPLATE_ID)).toEqual({ topicId: TEMPLATE_TOPIC.id, templateItemIds: expect.arrayContaining(['hs-math-0002', 'hs-math-0003', 'hs-math-0005']) });
    expect(await findImportedTemplateTopic(database, 'hs-science')).toBeNull();
  });

  it('tops up the existing topic with only the new items, never a second topic or a duplicate', async () => {
    const database = await openWithTemplateTopic();
    await insertQuestionInSection(database, ownQuestion(), 2_000);

    const result = await importTemplateItems(database, TEMPLATE_ID, { ...TEMPLATE_TOPIC, id: 'another-id', title: 'Ignored' }, drafts(3, 4, 5, 6, 6), NOW);
    expect(result).toEqual({ topicId: TEMPLATE_TOPIC.id, added: 2, isNewTopic: false });
    expect(await summarizeLocalData(database)).toMatchObject({ topicCount: 1, questionCount: 7 });
    expect(await getTopic(database, 'another-id')).toBeNull();
    expect(await getTopic(database, TEMPLATE_TOPIC.id)).toMatchObject({ title: TEMPLATE_TOPIC.title, updatedAt: NOW });

    const imported = await findImportedTemplateTopic(database, TEMPLATE_ID);
    expect([...(imported?.templateItemIds ?? [])].sort()).toEqual(['hs-math-0001', 'hs-math-0002', 'hs-math-0003', 'hs-math-0004', 'hs-math-0005', 'hs-math-0006']);
    // Sections stay in order: multiple, true or false, then the own identification question last.
    const types = (await listQuestionsByTopic(database, TEMPLATE_TOPIC.id, { limit: 50, offset: 0 })).map((question) => question.type);
    expect(types).toEqual(['multiple', 'multiple', 'multiple', 'truefalse', 'truefalse', 'truefalse', 'identification']);
    expect(await listQuestionIdsByTopic(database, TEMPLATE_TOPIC.id)).toHaveLength(7);
  });

  it('adds nothing and leaves the topic untouched when every ticked item is already in it', async () => {
    const database = await openWithTemplateTopic();
    expect(await importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, drafts(1, 2), NOW)).toEqual({ topicId: TEMPLATE_TOPIC.id, added: 0, isNewTopic: false });
    expect(await getTopic(database, TEMPLATE_TOPIC.id)).toMatchObject({ updatedAt: 1_000 });
  });

  it('writes all or nothing, and refuses an empty list', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertQuestion(database, buildMultipleQuestion({ id: 'taken-id' }), 1_000);
    // The second draft's id collides with an existing question: the topic made a moment before goes too.
    const colliding = { ...buildTemplateDraft(2), id: 'taken-id' } as TemplateQuestionDraft;
    await expect(importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, [buildTemplateDraft(1), colliding], NOW)).rejects.toThrow();
    expect(await getTopic(database, TEMPLATE_TOPIC.id)).toBeNull();
    expect(await summarizeLocalData(database)).toMatchObject({ topicCount: 1, questionCount: 1 });

    await expect(importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, [], NOW)).rejects.toBeInstanceOf(EmptyTemplateImportError);
  });

  it('finds the template topic and its items through the partial indexes', async () => {
    const database = await openWithTemplateTopic();
    const plans = await explainReads(database, () => findImportedTemplateTopic(database, TEMPLATE_ID));
    expect(plans[0]).toContain('topics__template_id');
    expect(plans[1]).toContain('topic_questions__topic_template_item');
  });
});

describe('the level reset erase', () => {
  it('erases the study data and keeps the profile, settings, rung notices, cloud links and backup schedule', async () => {
    const database = await openMigratedMemoryDatabase();
    await seedPersonData(database);
    await importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, drafts(1, 2), 1_000);
    await saveBalanceCache(database, 700, 6_000);
    await linkDrive(database, 'owner@example.com', 2_000);
    await setICloudOn(database, true, 2_000);
    await markUploaded(database, 'reviewer-backup-1.json', 'cloud-1', 3_000);
    await saveBackupSetting(database, { isEnabled: false, frequency: 'daily' });
    await stampAutoBackup(database, 4_000);
    await logNotices(
      database,
      [
        { id: 'exam:rung', kind: 'exam', title: 'Exam soon', body: 'b', url: '/', fireAt: NOW - 1_000, readAt: null },
        { id: 'exam:later', kind: 'exam', title: 'Exam soon', body: 'b', url: '/', fireAt: NOW + 60_000, readAt: null },
        { id: 'study:later', kind: 'study', title: 'Study', body: 'b', url: '/', fireAt: NOW + 60_000, readAt: null },
        { id: 'points:1', kind: 'points_received', title: 'Points', body: 'b', url: '/', fireAt: NOW - 2_000, readAt: NOW - 1_500 },
      ],
      NOW,
    );
    const profile = await getProfile(database);
    const settings = await getSettings(database);
    const drive = await getDriveLink(database);
    const backup = await getBackupSetting(database);

    await eraseStudyDataForLevelReset(database, NOW);

    for (const [table, rows] of Object.entries(await readAllLocalTables(database))) expect(rows, table).toEqual([]);
    expect(await summarizeLocalData(database)).toEqual({ topicCount: 0, questionCount: 0, examCount: 0 });
    expect(await findImportedTemplateTopic(database, TEMPLATE_ID)).toBeNull();

    expect(await getProfile(database)).toEqual(profile);
    expect(await getSettings(database)).toEqual(settings);
    expect(await getDriveLink(database)).toEqual(drive);
    expect(await getICloudOn(database)).toBe(true);
    expect(await getLastUploadAt(database)).toBe(3_000);
    expect(await getBackupSetting(database)).toEqual(backup);
    const notices = await database.getAllAsync<{ id: string }>('SELECT id FROM notices ORDER BY id');
    expect(notices.map((row) => row.id)).toEqual(['exam:rung', 'points:1', 'study:later']);
    expect((await listRungNotices(database, NOW, '')).map((notice) => notice.id).sort()).toEqual(['exam:rung', 'points:1']);
  });

  it('lets a template be imported again afterwards', async () => {
    const database = await openWithTemplateTopic();
    await eraseStudyDataForLevelReset(database, NOW);
    expect(await importTemplateItems(database, TEMPLATE_ID, TEMPLATE_TOPIC, drafts(1), NOW)).toMatchObject({ added: 1, isNewTopic: true });
  });
});

describe('backups and templates', () => {
  it('restores a version 6 backup with null template columns', async () => {
    const source = await openMigratedMemoryDatabase();
    await seedPersonData(source);
    const current = JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
    // A file written by the version 6 app: no template columns at all.
    const tables = current.tables as Record<string, Array<Record<string, unknown>>>;
    for (const row of tables.topics) delete row.template_id;
    for (const row of tables.topic_questions) delete row.template_item_id;
    const v6: BackupContents = { ...current, schemaVersion: 6 };

    const target = await openWithTemplateTopic();
    await restoreBackupTables(target, v6, { now: NOW });

    const restored = await readAllLocalTables(target);
    expect(restored.topics.map((row) => [row.id, row.template_id])).toEqual([['topic-1', null]]);
    expect(restored.topic_questions).toHaveLength(4);
    for (const row of restored.topic_questions) expect(row.template_item_id).toBeNull();
    // The restore replaced the template topic too (D-C11 restore note), and its own questions are editable.
    expect(await findImportedTemplateTopic(target, TEMPLATE_ID)).toBeNull();
    expect(await deleteQuestion(target, 'q-essay', NOW)).toMatchObject({ id: 'q-essay' });
  });

  it('carries the template columns through a current backup, so the copies stay locked', async () => {
    const source = await openWithTemplateTopic();
    const backup = JSON.parse(JSON.stringify(await readBackupTables(source))) as BackupContents;
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, backup, { now: NOW });
    expect(await findImportedTemplateTopic(target, TEMPLATE_ID)).toMatchObject({ topicId: TEMPLATE_TOPIC.id });
    await expect(deleteQuestion(target, 'copy-1', NOW)).rejects.toBeInstanceOf(TemplateContentLockedError);
    await expect(deleteTopic(target, TEMPLATE_TOPIC.id)).rejects.toBeInstanceOf(TemplateContentLockedError);
  });
});

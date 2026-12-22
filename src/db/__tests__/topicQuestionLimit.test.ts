import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_TOPIC_QUESTIONS } from '@/lib/pointUnits';
import { findSubjectTemplates } from '@/features/templates/templateCatalog';
import { toQuestionDraft } from '@/features/templates/templateQuestions';
import type { TopicQuestion } from '../records';
import { readBackupTables, restoreBackupTables, type BackupContents } from '../repositories/backupRestore';
import { deleteQuestion, insertQuestion, insertQuestionInSection, insertQuestionInSectionIfRoom, restoreQuestion } from '../repositories/questions';
import { insertTemplateQuestions } from '../repositories/templateQuestionImport';
import { getTopic, insertTopic } from '../repositories/topics';
import { buildMultipleQuestion, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '../testing/memoryDatabase';
import { keepOriginalMathematicsSets } from '@/testing/originalMathematicsSets';

/** A topic holds at most 100 questions (Addendum E): the writes count it again inside their own transaction. */
const NOW = 1_800_000_000_000;
let database: TestDatabase;
let nextId = 0;
const makeId = () => `gen-${(nextId += 1)}`;
const typed = (n: number, topicId = 'topic-1'): TopicQuestion => buildMultipleQuestion({ id: `typed-${topicId}-${n}`, topicId, question: `Typed ${n}` });
const countRows = async (topicId = 'topic-1') => (await database.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_questions WHERE topic_id = ?', topicId))?.total;
const fill = async (count: number, topicId = 'topic-1') => {
  for (let n = 0; n < count; n += 1) await insertQuestion(database, { ...typed(n, topicId), sortingOrder: n }, 1_000);
};
const mathDrafts = (): TopicQuestion[] =>
  keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items).map((item) => toQuestionDraft(item, 'topic-1', makeId));

beforeEach(async () => {
  nextId = 0;
  database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic({ id: 'topic-1', updatedAt: 1_000 }));
});

describe('Add question and Next question write (AC25)', () => {
  it('adds one more at 99, and none at 100, writing nothing and leaving the topic untouched', async () => {
    await fill(99);
    const added = await insertQuestionInSectionIfRoom(database, typed(1_000), NOW);
    expect(added?.id).toBe('typed-topic-1-1000');
    expect(await countRows()).toBe(100);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(NOW);

    expect(await insertQuestionInSectionIfRoom(database, typed(1_001), NOW + 5)).toBeNull();
    expect(await countRows()).toBe(100);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(NOW);
  });

  it('adds one of two quick taps at 99: the app writes one after the other, and the second counts again and finds it full', async () => {
    await fill(99);
    const first = await insertQuestionInSectionIfRoom(database, typed(1_000), NOW);
    const second = await insertQuestionInSectionIfRoom(database, typed(1_001), NOW);
    expect([first === null, second === null]).toEqual([false, true]);
    expect(await countRows()).toBe(100);
  });

  it('refuses a topic that is already over 100, which keeps everything it has', async () => {
    await fill(120);
    expect(await insertQuestionInSectionIfRoom(database, typed(2_000), NOW)).toBeNull();
    expect(await countRows()).toBe(120);
  });

  it('counts only its own topic', async () => {
    await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Other' }));
    await fill(100, 'topic-2');
    expect(await insertQuestionInSectionIfRoom(database, typed(1), NOW)).not.toBeNull();
  });

  it('uses one count query, not one per question', async () => {
    await fill(50);
    const reads = vi.spyOn(database, 'getFirstAsync');
    await insertQuestionInSectionIfRoom(database, typed(1_000), NOW);
    expect(reads.mock.calls.filter(([sql]) => /COUNT\(\*\)/.test(String(sql)))).toHaveLength(1);
  });
});

describe('importing template questions with the limit (AC26)', () => {
  it('with 60 in the topic takes a subject of 60 only when 40 are picked, and ends at exactly 100', async () => {
    await fill(60);
    const drafts = mathDrafts();
    expect(drafts).toHaveLength(60);
    expect(await insertTemplateQuestions(database, 'topic-1', drafts.slice(0, 40), NOW)).toEqual({ status: 'imported', count: 40 });
    expect(await countRows()).toBe(MAX_TOPIC_QUESTIONS);
  });

  it('writes nothing, and says full, when more are picked than fit (the topic filled after the picker read it)', async () => {
    await fill(60);
    expect(await insertTemplateQuestions(database, 'topic-1', mathDrafts(), NOW)).toEqual({ status: 'full' });
    expect(await countRows()).toBe(60);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(1_000);
  });

  it('says full for a full topic, and still tells a topic that is gone from a full one', async () => {
    await fill(100);
    expect(await insertTemplateQuestions(database, 'topic-1', mathDrafts().slice(0, 1), NOW)).toEqual({ status: 'full' });
    expect(await insertTemplateQuestions(database, 'gone', mathDrafts().slice(0, 1), NOW)).toEqual({ status: 'missing' });
  });

  it('counts only new questions against the room: ones already in do not use it', async () => {
    const drafts = mathDrafts();
    await insertTemplateQuestions(database, 'topic-1', drafts.slice(0, 50), NOW);
    await fill(45);
    // 95 held; 50 of the 60 are already in, so 10 are new and only 5 fit.
    expect(await insertTemplateQuestions(database, 'topic-1', drafts, NOW)).toEqual({ status: 'full' });
    expect(await insertTemplateQuestions(database, 'topic-1', drafts.slice(0, 55), NOW)).toEqual({ status: 'imported', count: 5 });
    expect(await countRows()).toBe(100);
  });
});

describe('what the limit never takes away (AC28)', () => {
  it('Undo at 100 puts the question back and makes 101', async () => {
    await fill(100);
    const deleted = await deleteQuestion(database, 'typed-topic-1-40', NOW);
    expect(await countRows()).toBe(99);
    await insertQuestionInSectionIfRoom(database, typed(1_000), NOW);
    expect(await countRows()).toBe(100);
    await restoreQuestion(database, deleted as TopicQuestion, NOW);
    expect(await countRows()).toBe(101);
  });

  it('a backup with 130 questions in one topic restores all 130', async () => {
    await fill(130);
    const backup = JSON.parse(JSON.stringify(await readBackupTables(database))) as BackupContents;
    const phone = await openMigratedMemoryDatabase();
    await restoreBackupTables(phone, backup);
    expect((await phone.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_questions'))?.total).toBe(130);
  });

  it('insertQuestionInSection (seeding, tests) stays unlimited', async () => {
    await fill(100);
    await insertQuestionInSection(database, typed(5_000), NOW);
    expect(await countRows()).toBe(101);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { deleteQuestion, insertQuestion, restoreQuestion, saveEditedQuestion, getQuestion } from '../repositories/questions';
import { listQuestionContentKeysInTopic } from '../repositories/questionContents';
import { insertTemplateQuestions } from '../repositories/templateQuestionImport';
import { getTopic, insertTopic } from '../repositories/topics';
import { buildMultipleQuestion, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '../testing/memoryDatabase';
import type { TopicQuestion } from '../records';
import { findSubjectTemplates } from '@/features/templates/templateCatalog';
import { buildTemplateItemKey, toQuestionDraft } from '@/features/templates/templateQuestions';
import { keepOriginalMathematicsSets } from '@/testing/originalMathematicsSets';

const NOW = 1_800_000_000_000;
let database: TestDatabase;
let nextId = 0;
const makeId = () => `gen-${(nextId += 1)}`;

type Item = NonNullable<ReturnType<typeof findSubjectTemplates>>['templates'][number]['items'][number];
/** The 60 original questions of High School Mathematics (later grade sets are left out, so the counts stay the same). */
const mathItems = (): Item[] => keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items);
const draftsOf = (items: Item[], topicId = 'topic-1'): TopicQuestion[] => items.map((item) => toQuestionDraft(item, topicId, makeId));
const countRows = async (topicId = 'topic-1') => (await database.getAllAsync<{ id: string }>('SELECT id FROM topic_questions WHERE topic_id = ?', topicId)).length;
const firstOf = (type: 'multiple' | 'truefalse') => mathItems().find((item) => item.type === type) as Item;
const idOfRow = async (text: string) => (await database.getFirstAsync<{ id: string }>('SELECT id FROM topic_questions WHERE question = ?', text))?.id ?? '';

beforeEach(async () => {
  nextId = 0;
  database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic({ id: 'topic-1', createdAt: 1_000, updatedAt: 1_000 }));
});

describe('importing template questions into a topic', () => {
  it('adds every question in one go, each type after its own section, in the catalogue order', async () => {
    const items = mathItems();
    expect(items).toHaveLength(60);
    expect(await insertTemplateQuestions(database, 'topic-1', draftsOf(items), NOW)).toEqual({ status: 'imported', count: 60 });
    const rows = await database.getAllAsync<{ question: string; sorting_order: number }>('SELECT question, sorting_order FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order', 'topic-1');
    expect(rows.map((row) => row.sorting_order)).toEqual(Array.from({ length: 60 }, (_, index) => index));
    const expected = [...items.filter((item) => item.type === 'multiple'), ...items.filter((item) => item.type === 'truefalse')].map((item) => item.question);
    expect(rows.map((row) => row.question)).toEqual(expected);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(NOW);
  });

  it('stores exactly what a typed question stores: both template columns stay null (AC18)', async () => {
    await insertTemplateQuestions(database, 'topic-1', draftsOf(mathItems().slice(0, 5)), NOW);
    expect(await database.getAllAsync('SELECT id FROM topic_questions WHERE template_item_id IS NOT NULL')).toEqual([]);
    expect(await database.getAllAsync('SELECT id FROM topics WHERE template_id IS NOT NULL')).toEqual([]);
    expect(await database.getAllAsync('SELECT topic_id FROM topic_section_directions')).toEqual([]);
  });

  it('skips the 25 already in, adds 35, and leaves 60 with no duplicate', async () => {
    const items = mathItems();
    await insertTemplateQuestions(database, 'topic-1', draftsOf(items.slice(0, 25)), NOW);
    expect(await insertTemplateQuestions(database, 'topic-1', draftsOf(items), NOW + 1)).toEqual({ status: 'imported', count: 35 });
    expect(await countRows()).toBe(60);
    expect(new Set(await listQuestionContentKeysInTopic(database, 'topic-1')).size).toBe(60);
  });

  it('adds a repeated draft once, and writes nothing (not even the topic time) when everything is already in', async () => {
    const [first, second] = mathItems();
    expect(await insertTemplateQuestions(database, 'topic-1', [...draftsOf([first]), ...draftsOf([first, second])], NOW)).toEqual({ status: 'imported', count: 2 });
    expect(await insertTemplateQuestions(database, 'topic-1', draftsOf([first, second]), NOW + 5)).toEqual({ status: 'imported', count: 0 });
    expect(await countRows()).toBe(2);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(NOW);
  });

  it('answers missing and writes nothing for a topic that is gone', async () => {
    expect(await insertTemplateQuestions(database, 'gone', draftsOf(mathItems().slice(0, 3), 'gone'), NOW)).toEqual({ status: 'missing' });
    expect(await countRows('gone')).toBe(0);
  });

  it('rolls everything back when one row collides', async () => {
    await insertQuestion(database, buildMultipleQuestion({ id: 'own-1', topicId: 'topic-1' }), 2_000);
    const drafts = draftsOf(mathItems().slice(0, 4));
    drafts[3] = { ...drafts[3], id: 'own-1' };
    await expect(insertTemplateQuestions(database, 'topic-1', drafts, NOW)).rejects.toThrow();
    expect(await countRows()).toBe(1);
    expect((await getTopic(database, 'topic-1'))?.updatedAt).toBe(2_000);
  });

  it('lets the same question be in two topics', async () => {
    await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Second' }));
    const items = mathItems().slice(0, 3);
    await insertTemplateQuestions(database, 'topic-1', draftsOf(items), NOW);
    expect(await insertTemplateQuestions(database, 'topic-2', draftsOf(items, 'topic-2'), NOW)).toEqual({ status: 'imported', count: 3 });
  });

  it('lets a deleted question be imported again, and Undo simply puts the question back', async () => {
    const [first, second] = mathItems();
    await insertTemplateQuestions(database, 'topic-1', draftsOf([first, second]), NOW);
    const deleted = await deleteQuestion(database, await idOfRow(first.question), NOW + 1);
    expect(await listQuestionContentKeysInTopic(database, 'topic-1')).toEqual([buildTemplateItemKey(second)]);
    expect(await insertTemplateQuestions(database, 'topic-1', draftsOf([first, second]), NOW + 2)).toEqual({ status: 'imported', count: 1 });
    await restoreQuestion(database, deleted as TopicQuestion, NOW + 3);
    expect(await countRows()).toBe(3);
  });
});

describe('already in this topic is decided by content (AC19, AC20)', () => {
  const importOne = async (item: Item) => insertTemplateQuestions(database, 'topic-1', draftsOf([item]), NOW);
  const keys = () => listQuestionContentKeysInTopic(database, 'topic-1');

  it('counts an unchanged question as in, and an edited wording as not in, so it can be imported again', async () => {
    const item = firstOf('multiple');
    await importOne(item);
    expect(await keys()).toContain(buildTemplateItemKey(item));
    const saved = (await getQuestion(database, await idOfRow(item.question))) as Extract<TopicQuestion, { type: 'multiple' }>;
    await saveEditedQuestion(database, { ...saved, question: `${saved.question} (my wording)` }, NOW + 1);
    expect(await keys()).not.toContain(buildTemplateItemKey(item));
    expect(await importOne(item)).toEqual({ status: 'imported', count: 1 });
  });

  it('counts one changed choice as not in', async () => {
    const item = firstOf('multiple');
    await importOne(item);
    const saved = (await getQuestion(database, await idOfRow(item.question))) as Extract<TopicQuestion, { type: 'multiple' }>;
    await saveEditedQuestion(database, { ...saved, choices: saved.choices.map((choice, index) => (index === 0 ? { ...choice, choiceText: `${choice.choiceText} x` } : choice)) }, NOW + 1);
    expect(await keys()).not.toContain(buildTemplateItemKey(item));
    expect(await importOne(item)).toEqual({ status: 'imported', count: 1 });
  });

  it('keeps a question in when only the correct answer changed or the choices were reordered', async () => {
    const item = firstOf('multiple');
    await importOne(item);
    const id = await idOfRow(item.question);
    const saved = (await getQuestion(database, id)) as Extract<TopicQuestion, { type: 'multiple' }>;
    const flipped = saved.choices.map((choice, index) => ({ ...choice, isCorrect: index === (saved.choices.findIndex((entry) => entry.isCorrect) + 1) % saved.choices.length }));
    await saveEditedQuestion(database, { ...saved, choices: [...flipped].reverse() }, NOW + 1);
    expect(await keys()).toContain(buildTemplateItemKey(item));
    expect(await importOne(item)).toEqual({ status: 'imported', count: 0 });
  });

  it('counts a typed or Excel question with the same content as in, spaces and runs of spaces ignored but capitals not', async () => {
    const item = firstOf('multiple');
    const typed = buildMultipleQuestion({ id: 'typed-1', topicId: 'topic-1', question: `  ${item.question.replace(' ', '   ')}  `, choices: (item.choices ?? []).map((choice, index) => ({ id: `t-${index}`, choiceText: ` ${choice.text} `, isCorrect: choice.isCorrect })) });
    await insertQuestion(database, typed, NOW);
    expect(await importOne(item)).toEqual({ status: 'imported', count: 0 });
    const shouted = buildMultipleQuestion({ id: 'typed-2', topicId: 'topic-1', question: item.question.toUpperCase(), choices: typed.type === 'multiple' ? typed.choices.map((choice) => ({ ...choice, id: `u-${choice.id}` })) : [] });
    await insertQuestion(database, shouted, NOW);
    await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Other' }));
    expect(await insertTemplateQuestions(database, 'topic-2', draftsOf([item], 'topic-2'), NOW)).toEqual({ status: 'imported', count: 1 });
  });

  it('compares true or false by type and wording only', async () => {
    const item = firstOf('truefalse');
    await importOne(item);
    const id = await idOfRow(item.question);
    await database.runAsync('UPDATE topic_question_answer_true_false SET answer_is_true = 1 - answer_is_true WHERE topic_question_id = ?', id);
    expect(await keys()).toContain(buildTemplateItemKey(item));
    expect(await importOne(item)).toEqual({ status: 'imported', count: 0 });
  });
});

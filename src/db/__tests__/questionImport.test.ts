import { describe, expect, it, vi } from 'vitest';
import type { QuestionType, TopicQuestion } from '../records';
import { insertImportedQuestions } from '../repositories/questionImport';
import { makeRoomAt } from '../repositories/questionOrder';
import { listQuestionsPage } from '../repositories/questionList';
import { getQuestion, insertQuestion } from '../repositories/questions';
import { insertTopic, listSectionDirections, saveSectionDirection } from '../repositories/topics';
import { buildMultipleQuestion, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

const BEFORE = 1_000;
const NOW = 9_000;

const counter = () => {
  let next = 0;
  return () => `made-${(next += 1)}`;
};

const identification = (id: string, answer = 'Answer'): TopicQuestion => ({ id, topicId: 'topic-1', question: `Question ${id}`, point: 1, sortingOrder: 0, type: 'identification', answer });
const truefalse = (id: string, answerIsTrue = true): TopicQuestion => ({ id, topicId: 'topic-1', question: `Question ${id}`, point: 1, sortingOrder: 0, type: 'truefalse', answerIsTrue });
const essay = (id: string, answerGuide: string | null = null, lines = 6): TopicQuestion => ({ id, topicId: 'topic-1', question: `Question ${id}`, point: 5, sortingOrder: 0, type: 'essay', answerGuide, lines });
const multiple = (id: string, point = 1) => buildMultipleQuestion({ id, question: `Question ${id}`, point });

async function openWithTopic() {
  const database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic({ updatedAt: BEFORE }));
  return database;
}

async function readIds(database: Awaited<ReturnType<typeof openWithTopic>>) {
  const rows = await listQuestionsPage(database, 'topic-1', { search: '', limit: 1000, offset: 0 });
  return rows.map((row) => row.question.id);
}

async function readOrders(database: Awaited<ReturnType<typeof openWithTopic>>) {
  const rows = await database.getAllAsync<{ sorting_order: number }>('SELECT sorting_order FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order', 'topic-1');
  return rows.map((row) => row.sorting_order);
}

const directionTypes = async (database: Awaited<ReturnType<typeof openWithTopic>>) => (await listSectionDirections(database, 'topic-1')).map((d) => `${d.questionType}:${d.mode}:${d.text}`);

describe('makeRoomAt with a count', () => {
  it('moves everything from the position down by the count, and leaves earlier ones', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...identification('a'), sortingOrder: 0 }, BEFORE);
    await insertQuestion(database, { ...identification('b'), sortingOrder: 1 }, BEFORE);
    await insertQuestion(database, { ...identification('c'), sortingOrder: 2 }, BEFORE);
    await makeRoomAt(database, 'topic-1', 1, 3);
    expect(await readOrders(database)).toEqual([0, 4, 5]);
  });
});

describe('importing questions into a topic', () => {
  it('adds each type to its own section after the questions already there, in sheet order (AC13)', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...multiple('old-multiple'), sortingOrder: 0 }, BEFORE);
    await insertQuestion(database, { ...essay('old-essay'), sortingOrder: 1 }, BEFORE);

    const result = await insertImportedQuestions(
      database,
      'topic-1',
      [identification('new-id-1'), multiple('new-mc-1'), identification('new-id-2'), identification('new-id-3'), multiple('new-mc-2')],
      {},
      counter(),
      NOW,
    );

    expect(result).toEqual({ status: 'imported', count: 5 });
    expect(await readIds(database)).toEqual(['old-multiple', 'new-mc-1', 'new-mc-2', 'new-id-1', 'new-id-2', 'new-id-3', 'old-essay']);
    const orders = await readOrders(database);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it('stores each type with its key, points and lines', async () => {
    const database = await openWithTopic();
    const imported: TopicQuestion[] = [
      multiple('mc', 1.5),
      truefalse('tf', false),
      identification('id', 'Numerator'),
      essay('es', 'A guide.', 9),
    ];
    await insertImportedQuestions(database, 'topic-1', imported, {}, counter(), NOW);

    const mc = await getQuestion(database, 'mc');
    expect(mc).toMatchObject({ type: 'multiple', point: 1.5, topicId: 'topic-1' });
    expect(mc?.type === 'multiple' && mc.choices.map((choice) => [choice.choiceText, choice.isCorrect])).toEqual([
      ['Ribosome', false],
      ['Mitochondrion', true],
      ['Golgi body', false],
    ]);
    expect(await getQuestion(database, 'tf')).toMatchObject({ type: 'truefalse', answerIsTrue: false });
    expect(await getQuestion(database, 'id')).toMatchObject({ type: 'identification', answer: 'Numerator' });
    expect(await getQuestion(database, 'es')).toMatchObject({ type: 'essay', answerGuide: 'A guide.', lines: 9, point: 5 });
    expect(await readIds(database)).toEqual(['mc', 'tf', 'id', 'es']);
  });

  it('puts a new section between the ones around it without a clash', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...multiple('mc'), sortingOrder: 0 }, BEFORE);
    await insertQuestion(database, { ...essay('es'), sortingOrder: 1 }, BEFORE);
    await insertImportedQuestions(database, 'topic-1', [truefalse('tf-1'), truefalse('tf-2')], {}, counter(), NOW);
    expect(await readIds(database)).toEqual(['mc', 'tf-1', 'tf-2', 'es']);
    expect(await readOrders(database)).toEqual([0, 1, 2, 3]);
  });

  it('touches the topic once', async () => {
    const database = await openWithTopic();
    const run = vi.spyOn(database, 'runAsync');
    await insertImportedQuestions(database, 'topic-1', [identification('a'), identification('b'), multiple('c')], {}, counter(), NOW);
    const touches = run.mock.calls.filter(([source]) => String(source).startsWith('UPDATE topics SET updated_at'));
    expect(touches).toHaveLength(1);
    expect(await database.getFirstAsync('SELECT updated_at FROM topics WHERE id = ?', 'topic-1')).toEqual({ updated_at: NOW });
  });

  it('shifts each section once, however many questions it brings', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...essay('es'), sortingOrder: 0 }, BEFORE);
    const run = vi.spyOn(database, 'runAsync');
    await insertImportedQuestions(database, 'topic-1', [identification('a'), identification('b'), identification('c'), multiple('d')], {}, counter(), NOW);
    const shifts = run.mock.calls.filter(([source]) => String(source).includes('sorting_order = sorting_order +'));
    expect(shifts).toHaveLength(2);
  });
});

describe('section directions from the sheet (AC14)', () => {
  const directions: Partial<Record<QuestionType, string>> = { multiple: 'Encircle the letter.', truefalse: 'Write TRUE or FALSE.' };

  it('saves only the direction for a section that had no questions, as custom', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...multiple('old'), sortingOrder: 0 }, BEFORE);
    await insertImportedQuestions(database, 'topic-1', [multiple('new-mc'), truefalse('new-tf')], directions, counter(), NOW);
    expect(await directionTypes(database)).toEqual(['truefalse:custom:Write TRUE or FALSE.']);
  });

  it('replaces a template row but never a custom or none one', async () => {
    const database = await openWithTopic();
    await saveSectionDirection(database, 'row-mc', 'topic-1', { questionType: 'multiple', mode: 'template', text: 'Template line.' });
    await saveSectionDirection(database, 'row-tf', 'topic-1', { questionType: 'truefalse', mode: 'custom', text: 'My own line.' });
    await saveSectionDirection(database, 'row-id', 'topic-1', { questionType: 'identification', mode: 'none', text: '' });
    await insertImportedQuestions(
      database,
      'topic-1',
      [multiple('mc'), truefalse('tf'), identification('id')],
      { ...directions, identification: 'Write the answer.' },
      counter(),
      NOW,
    );
    expect(await directionTypes(database)).toEqual(['identification:none:', 'multiple:custom:Encircle the letter.', 'truefalse:custom:My own line.']);
  });

  it('does not store directions for a section that got no questions', async () => {
    const database = await openWithTopic();
    await insertImportedQuestions(database, 'topic-1', [multiple('mc')], directions, counter(), NOW);
    expect(await directionTypes(database)).toEqual(['multiple:custom:Encircle the letter.']);
  });
});

describe('when the import cannot be written', () => {
  it('writes nothing when the topic is gone (AC17)', async () => {
    const database = await openWithTopic();
    const result = await insertImportedQuestions(database, 'no-such-topic', [identification('a')], { identification: 'Text.' }, counter(), NOW);
    expect(result).toEqual({ status: 'missing' });
    expect(await database.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_questions')).toEqual({ total: 0 });
    expect(await database.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_section_directions')).toEqual({ total: 0 });
  });

  it('rolls everything back when a question fails midway (AC16)', async () => {
    const database = await openWithTopic();
    await insertQuestion(database, { ...multiple('old'), sortingOrder: 0 }, BEFORE);
    await insertQuestion(database, { ...essay('old-essay'), sortingOrder: 1 }, BEFORE);

    // The last question reuses an id that exists, so its insert is refused after the others went in.
    await expect(
      insertImportedQuestions(database, 'topic-1', [multiple('new-mc'), truefalse('new-tf'), identification('old')], { truefalse: 'Write TRUE or FALSE.' }, counter(), NOW),
    ).rejects.toThrow();

    expect(await readIds(database)).toEqual(['old', 'old-essay']);
    expect(await readOrders(database)).toEqual([0, 1]);
    expect(await directionTypes(database)).toEqual([]);
    expect(await database.getFirstAsync('SELECT updated_at FROM topics WHERE id = ?', 'topic-1')).toEqual({ updated_at: BEFORE });
    expect(await database.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM topic_question_answer_true_false")).toEqual({ total: 0 });
  });
});

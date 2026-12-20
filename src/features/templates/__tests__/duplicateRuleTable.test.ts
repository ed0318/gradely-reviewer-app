import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import type { TopicQuestion } from '@/db/records';
import type { ParsedQuestions } from '@/features/questionImport/questionSheet';
import type { TemplateItem } from '../templateTypes';

/**
 * QA, Addenda B and D (AC19, AC20, AC22, AC23): the one rule for "already in this topic", as a table, through both ways in. The topic
 * holds `held`; the same question arrives as `next`. Each row is tried as a template import and as an Excel import, with the
 * number the student sees before importing (the picker's keys, the Excel preview) checked against what is really written.
 */
const state = vi.hoisted(() => ({ database: null as unknown, nextId: 0 }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/lib/ids', () => ({ createId: () => `id-${(state.nextId += 1)}` }));
vi.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: '' } }));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));

const { importQuestionsIntoTopic, readHeldQuestions } = await import('@/features/questionImport/actions');
const { planExcelImport } = await import('@/features/questionImport/importPlan');
const { importTemplateQuestions } = await import('../templateImportActions');
const { readTopicQuestionKeys } = await import('../templateImportQueries');
const { buildTemplateItemKey } = await import('../templateQuestions');

type Multiple = { question: string; choices: string[]; correct: number };
type TrueFalse = { question: string; answerIsTrue: boolean };
type Content = Multiple | TrueFalse;
const isMultiple = (content: Content): content is Multiple => 'choices' in content;

const BASE: Multiple = { question: 'Sino ang sumulat ng Noli Me Tangere?', choices: ['José Rizal', 'Andrés Bonifacio', 'Marcelo H. del Pilar', 'Emilio Aguinaldo'], correct: 0 };
const NBSP = '\u00a0';

const toHeld = (content: Content): TopicQuestion => {
  const base = { id: 'held', topicId: 'topic-1', question: content.question, point: 1, sortingOrder: 0 };
  if (!isMultiple(content)) return { ...base, type: 'truefalse', answerIsTrue: content.answerIsTrue };
  return { ...base, type: 'multiple', choices: content.choices.map((choiceText, index) => ({ id: `held-${index}`, choiceText, isCorrect: index === content.correct })) };
};
const toItem = (content: Content): TemplateItem =>
  (isMultiple(content)
    ? { id: 'item-0001', type: 'multiple', question: content.question, choices: content.choices.map((text, index) => ({ text, isCorrect: index === content.correct })) }
    : { id: 'item-0001', type: 'truefalse', question: content.question, answerIsTrue: content.answerIsTrue }) as TemplateItem;
const toParsed = (content: Content): ParsedQuestions => ({
  questions: [
    isMultiple(content)
      ? { type: 'multiple', prompt: content.question, points: 1, choices: content.choices, answer: 'ABCDEF'[content.correct], lines: 3 }
      : { type: 'truefalse', prompt: content.question, points: 1, choices: [], answer: content.answerIsTrue ? 'TRUE' : 'FALSE', lines: 3 },
  ],
  issues: [],
  directions: {},
});

let database: TestDatabase;
beforeEach(async () => {
  state.nextId = 0;
  database = await openMigratedMemoryDatabase();
  state.database = database;
  await insertTopic(database, buildTopic());
});

async function expectBothWays(held: Content, next: Content, isSame: boolean): Promise<void> {
  await insertQuestion(database, toHeld(held), 1_000);
  const item = toItem(next);
  expect((await readTopicQuestionKeys('topic-1')).includes(buildTemplateItemKey(item)), 'the picker says Already in this topic').toBe(isSame);
  const plan = planExcelImport(toParsed(next), 'topic-1', await readHeldQuestions('topic-1'));
  expect(plan, 'the Excel preview').toMatchObject({ skippedCount: isSame ? 1 : 0, landingCount: isSame ? 0 : 1 });

  expect(await importTemplateQuestions('topic-1', [item], 2_000), 'from templates').toEqual({ status: 'imported', count: isSame ? 0 : 1 });
  // Whatever was added above is now held, so the same content from Excel always adds nothing: the two ways see each other.
  expect(await importQuestionsIntoTopic('topic-1', toParsed(next), 3_000), 'then from Excel').toEqual({ status: 'imported', count: 0 });

  await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Excel first' }));
  await insertQuestion(database, { ...toHeld(held), id: 'held-2', topicId: 'topic-2', ...(isMultiple(held) ? { choices: (toHeld(held) as Extract<TopicQuestion, { type: 'multiple' }>).choices.map((choice) => ({ ...choice, id: `${choice.id}-2` })) } : {}) } as TopicQuestion, 1_000);
  expect(await importQuestionsIntoTopic('topic-2', toParsed(next), 2_000), 'from Excel').toEqual({ status: 'imported', count: isSame ? 0 : 1 });
}

describe('the same question: skipped by both ways in', () => {
  it.each<[string, Content, Content]>([
    ['nothing changed', BASE, BASE],
    ['only the correct answer changed', BASE, { ...BASE, correct: 2 }],
    ['choices in another order', BASE, { ...BASE, choices: [...BASE.choices].reverse(), correct: 3 }],
    ['spaces around the question', BASE, { ...BASE, question: `  ${BASE.question} ` }],
    ['two spaces, a tab or a new line between words', BASE, { ...BASE, question: 'Sino  ang\tsumulat\nng Noli Me Tangere?' }],
    ['a non-breaking space between words, as pasted from Word', BASE, { ...BASE, question: BASE.question.replace('ng Noli', `ng${NBSP}Noli`) }],
    ['a non-breaking space inside and after a choice', BASE, { ...BASE, choices: [`José${NBSP}Rizal${NBSP}`, ...BASE.choices.slice(1)] }],
    ['ñ and accents typed the same way', { ...BASE, question: 'Ano ang dinggín ng Niño sa Peñafrancia?' }, { ...BASE, question: 'Ano ang dinggín ng Niño sa Peñafrancia?' }],
    ['true or false with the other answer', { question: 'Ang araw ay bituin.', answerIsTrue: true }, { question: 'Ang araw ay bituin.', answerIsTrue: false }],
  ])('%s', (_name, held, next) => expectBothWays(held, next, true));
});

describe('a changed question: imported by both ways in', () => {
  it.each<[string, Content, Content]>([
    ['one word changed', BASE, { ...BASE, question: 'Sino ang sumulat ng El Filibusterismo?' }],
    ['one choice changed', BASE, { ...BASE, choices: [...BASE.choices.slice(0, 3), 'Apolinario Mabini'] }],
    ['one choice removed', BASE, { ...BASE, choices: BASE.choices.slice(0, 3) }],
    ['one choice added', BASE, { ...BASE, choices: [...BASE.choices, 'Juan Luna'] }],
    ['capital letters changed', BASE, { ...BASE, question: BASE.question.toUpperCase() }],
    ['the question mark removed', BASE, { ...BASE, question: BASE.question.slice(0, -1) }],
    ['an accent or ñ typed as a plain letter', { ...BASE, question: 'Saan ang Parañaque?' }, { ...BASE, question: 'Saan ang Paranaque?' }],
    ['a space removed between words', BASE, { ...BASE, question: BASE.question.replace('Me Tangere', 'MeTangere') }],
    ['the same words as another type', { question: BASE.question, answerIsTrue: true }, BASE],
    ['a true or false statement reworded', { question: 'Ang araw ay bituin.', answerIsTrue: true }, { question: 'Ang araw ay planeta.', answerIsTrue: false }],
  ])('%s', (_name, held, next) => expectBothWays(held, next, false));
});

/** "ñ" can be stored as one character (NFC) or as "n" plus a combining tilde (NFD, from a PDF or a Mac file): both are the same question. */
describe('the same letters in another Unicode form', () => {
  it.each<[string, Content, Content]>([
    ['ñ in the question', { ...BASE, question: 'Saan ang Parañaque?'.normalize('NFD') }, { ...BASE, question: 'Saan ang Parañaque?'.normalize('NFC') }],
    ['é in a choice', { ...BASE, choices: BASE.choices.map((choice) => choice.normalize('NFD')) }, BASE],
  ])('%s is the same question', (_name, held, next) => expectBothWays(held, next, true));
});

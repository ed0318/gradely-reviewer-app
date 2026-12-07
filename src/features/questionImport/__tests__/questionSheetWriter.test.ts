import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { SectionDirection, TopicQuestion } from '@/db/records';
import { buildMultipleQuestion } from '@/db/testing/fixtures';
import { MAX_CELL_LENGTH, buildExportFileName, buildTopicWorkbook, toImportedQuestions } from '../questionSheetWriter';
import { README_ROWS, TEMPLATE_HEADER, buildTemplateWorkbook, parseQuestionFile, type ImportedQuestion } from '../questionSheet';
import { toTopicQuestions } from '../toTopicQuestions';

const base = (order: number) => ({ topicId: 'topic-1', point: 1, sortingOrder: order });

const choices = (id: string, texts: string[], correctAt: number) =>
  texts.map((choiceText, index) => ({ id: `${id}-${index}`, choiceText, isCorrect: index === correctAt }));

/** Every type, in section order: multiple with 2 and 6 choices, true and false both ways, identification, essay with 7 lines. */
const everyType = (): TopicQuestion[] => [
  { ...base(0), id: 'm2', type: 'multiple', question: 'Pick one.', point: 0.5, choices: choices('m2', ['Yes', 'No'], 1) },
  { ...base(1), id: 'm6', type: 'multiple', question: 'Which is the sixth letter?', point: 2, choices: choices('m6', ['A', 'B', 'C', 'D', 'E', 'F'], 5) },
  { ...base(2), id: 'tf1', type: 'truefalse', question: 'A fraction can be greater than 1.', answerIsTrue: true },
  { ...base(3), id: 'tf2', type: 'truefalse', question: 'Zero is a natural number.', point: 1.5, answerIsTrue: false },
  { ...base(4), id: 'id1', type: 'identification', question: 'The top number of a fraction.', point: 3, answer: 'Numerator' },
  { ...base(5), id: 'es1', type: 'essay', question: 'Explain why 0.5 = 1/2.', point: 5, answerGuide: '0.5 is five tenths, which reduces to 1/2.', lines: 7 },
  { ...base(6), id: 'es2', type: 'essay', question: 'Describe a ratio.', point: 4, answerGuide: null, lines: 4 },
];

const directions = (): SectionDirection[] => [
  { questionType: 'multiple', mode: 'custom', text: 'Encircle the letter of the correct answer.' },
  { questionType: 'essay', mode: 'custom', text: 'Answer in complete sentences.' },
];

const asRows = (bytes: Uint8Array, sheetName: string): string[][] => {
  const book = XLSX.read(bytes, { type: 'array' });
  return XLSX.utils.sheet_to_json<string[]>(book.Sheets[sheetName], { header: 1, raw: false, defval: '' });
};

describe('writing a topic as a workbook', () => {
  it('reads back as the same questions and directions, for every type (X4)', () => {
    const questions = everyType();
    const parsed = parseQuestionFile(buildTopicWorkbook({ questions, directions: directions() }));

    expect(parsed.issues).toEqual([]);
    expect(parsed.questions).toEqual(toImportedQuestions(questions));
    expect(parsed.directions).toEqual({ multiple: 'Encircle the letter of the correct answer.', essay: 'Answer in complete sentences.' });
  });

  it('keeps the order of the questions it is given (E3)', () => {
    const parsed = parseQuestionFile(buildTopicWorkbook({ questions: everyType(), directions: [] }));
    expect(parsed.questions.map((question) => question.prompt)).toEqual(everyType().map((question) => question.question));
  });

  it('puts a section\'s directions on its first row only, and none for the mode "none" or blank text', () => {
    const rows = asRows(
      buildTopicWorkbook({
        questions: everyType(),
        directions: [
          { questionType: 'multiple', mode: 'custom', text: 'Choose.' },
          { questionType: 'truefalse', mode: 'none', text: 'Hidden.' },
          { questionType: 'identification', mode: 'template', text: '   ' },
        ],
      }),
      'Questions',
    );
    const directionColumn = rows.slice(1).map((row) => row[10]);
    expect(directionColumn).toEqual(['Choose.', '', '', '', '', '', '']);
  });

  it('has the template header plus a 12th column, lines, and writes lines for essays only', () => {
    const rows = asRows(buildTopicWorkbook({ questions: everyType(), directions: [] }), 'Questions');
    expect(rows[0]).toEqual([...TEMPLATE_HEADER, 'lines']);
    expect(rows.slice(1).map((row) => row[11])).toEqual(['', '', '', '', '', '7', '4']);
  });

  it('writes points as numbers and an answer for each type as the importers read it', () => {
    const rows = asRows(buildTopicWorkbook({ questions: everyType(), directions: [] }), 'Questions').slice(1);
    expect(rows.map((row) => row[9])).toEqual(['0.5', '2', '1', '1.5', '3', '5', '4']);
    expect(rows.map((row) => row[8])).toEqual(['B', 'F', 'TRUE', 'FALSE', 'Numerator', '0.5 is five tenths, which reduces to 1/2.', '']);
  });

  it('has a "Read me" sheet equal to the template\'s', () => {
    const exported = XLSX.read(buildTopicWorkbook({ questions: everyType(), directions: [] }), { type: 'array' });
    const template = XLSX.read(buildTemplateWorkbook(), { type: 'array' });
    expect(exported.SheetNames).toEqual(['Questions', 'Read me']);
    expect(asRows(buildTopicWorkbook({ questions: everyType(), directions: [] }), 'Read me')).toEqual(README_ROWS);
    expect(exported.Sheets['Read me']).toEqual(template.Sheets['Read me']);
  });

  it('writes no author or creator (privacy)', () => {
    const bytes = buildTopicWorkbook({ questions: everyType(), directions: [] });
    const book = XLSX.read(bytes, { type: 'array', bookProps: true });
    expect(book.Props?.Author).toBeUndefined();
    expect(book.Props?.LastAuthor).toBeUndefined();
  });

  it('keeps a question that starts with = as text, never a formula (X7)', () => {
    const questions: TopicQuestion[] = [
      { ...base(0), id: 'f1', type: 'identification', question: '=1+1', answer: '=SUM(A1)' },
      { ...base(1), id: 'f2', type: 'identification', question: '+5 and -3', answer: '@mention' },
    ];
    const bytes = buildTopicWorkbook({ questions, directions: [] });
    const sheet = XLSX.read(bytes, { type: 'array' }).Sheets.Questions;
    expect(sheet.B2).toMatchObject({ t: 's', v: '=1+1' });
    expect(sheet.B2.f).toBeUndefined();

    const parsed = parseQuestionFile(bytes);
    expect(parsed.questions.map((question) => [question.prompt, question.answer])).toEqual([
      ['=1+1', '=SUM(A1)'],
      ['+5 and -3', '@mention'],
    ]);
  });

  it('builds all 742 rows of a long topic (X9)', () => {
    const questions: TopicQuestion[] = Array.from({ length: 742 }, (_, index) => ({
      ...base(index),
      id: `q-${index}`,
      type: 'identification',
      question: `Item ${index + 1}`,
      answer: 'Yes',
    }));
    const parsed = parseQuestionFile(buildTopicWorkbook({ questions, directions: [] }));
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions).toHaveLength(742);
    expect(parsed.questions[741].prompt).toBe('Item 742');
  });

  it('refuses a cell longer than Excel allows (R3)', () => {
    const questions: TopicQuestion[] = [{ ...base(0), id: 'long', type: 'identification', question: 'x'.repeat(MAX_CELL_LENGTH + 1), answer: 'y' }];
    expect(() => buildTopicWorkbook({ questions, directions: [] })).toThrow();
  });
});

describe('toImportedQuestions', () => {
  it('is the inverse of toTopicQuestions', () => {
    const imported: ImportedQuestion[] = [
      { type: 'multiple', prompt: 'Q1', points: 2, choices: ['a', 'b', 'c'], answer: 'C', lines: 4 },
      { type: 'truefalse', prompt: 'Q2', points: 1, choices: [], answer: 'FALSE', lines: 4 },
      { type: 'identification', prompt: 'Q3', points: 0.5, choices: [], answer: 'Yes', lines: 4 },
      { type: 'essay', prompt: 'Q4', points: 5, choices: [], answer: 'A guide.', lines: 9 },
      { type: 'essay', prompt: 'Q5', points: 5, choices: [], answer: '', lines: 4 },
    ];
    let next = 0;
    const topicQuestions = toTopicQuestions(imported, 'topic-1', () => `id-${(next += 1)}`);
    expect(toImportedQuestions(topicQuestions)).toEqual(imported);
  });

  it('leaves the answer blank for a multiple-choice question with no correct choice picked', () => {
    const question = buildMultipleQuestion({ choices: choices('x', ['a', 'b'], -1) });
    expect(toImportedQuestions([question])[0].answer).toBe('');
  });
});

describe('the export file name (E5, X8)', () => {
  it('strips the characters a file name cannot hold and collapses spaces', () => {
    expect(buildExportFileName('Math: Ratio / Proportion?')).toBe('Math Ratio Proportion.xlsx');
    expect(buildExportFileName('  a\\b*c"d<e>f|g\th\n  i  ')).toBe('abcdefg h i.xlsx');
  });

  it('falls back when nothing is left', () => {
    expect(buildExportFileName('???')).toBe('Topic questions.xlsx');
    expect(buildExportFileName('   ')).toBe('Topic questions.xlsx');
    expect(buildExportFileName('')).toBe('Topic questions.xlsx');
  });

  it('cuts the title to 80 characters without splitting an emoji, and trims the cut', () => {
    expect(buildExportFileName('a'.repeat(100))).toBe(`${'a'.repeat(80)}.xlsx`);
    expect(buildExportFileName(`${'a'.repeat(79)} b`)).toBe(`${'a'.repeat(79)}.xlsx`);
    expect(buildExportFileName(`${'a'.repeat(79)}😀😀`)).toBe(`${'a'.repeat(79)}😀.xlsx`);
  });

  it('keeps ordinary titles, accents and dots', () => {
    expect(buildExportFileName('Señor Niño, Gr. 6 Math')).toBe('Señor Niño, Gr. 6 Math.xlsx');
  });
});

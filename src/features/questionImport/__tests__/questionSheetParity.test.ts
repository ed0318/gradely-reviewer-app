import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildTemplateWorkbook, parseQuestionFile, parseQuestionText, type ParsedQuestions } from '../questionSheet';
import { PARITY_CORPUS, type ParityInput } from './fixtures/gradelyAppParityCorpus';

/**
 * The proof that one file works in both apps. The golden file is what gradely-app's own parser made
 * of each corpus input; Reviewer's parser must make exactly the same of it. If gradely-app's format
 * changes, change questionSheet.ts with it and regenerate the corpus golden and the template fixture.
 */

const FIXTURES = join(__dirname, 'fixtures');
const golden = JSON.parse(readFileSync(join(FIXTURES, 'gradelyAppParityGolden.json'), 'utf8')) as Record<string, ParsedQuestions>;
const gradelyAppTemplate = new Uint8Array(readFileSync(join(FIXTURES, 'gradely-app-template.xlsx')));

const parseInput = (input: ParityInput): ParsedQuestions =>
  input.kind === 'text' ? parseQuestionText(input.text) : parseQuestionFile(new Uint8Array(Buffer.from(input.base64, 'base64')));

describe('parity with gradely-app: the same input gives the same questions and the same issues', () => {
  it.each(PARITY_CORPUS.map((input) => [input.name, input] as const))('%s', (_name, input) => {
    expect(parseInput(input)).toEqual(golden[input.name]);
  });

  it('has a golden answer for every input and no stale ones', () => {
    expect(Object.keys(golden).sort()).toEqual([...PARITY_CORPUS.map((input) => input.name), 'gradely-app template'].sort());
  });

  it('keeps the issue messages gradely-app shows for the row problems the corpus covers', () => {
    const messages = new Set(Object.values(golden).flatMap((parsed) => parsed.issues.map((issue) => issue.message)));
    for (const expected of [
      'The type is blank.',
      '"riddle" is not a type. Use multiple, truefalse, identification, essay.',
      'The question is blank.',
      '"abc" is not a valid number of points.',
      'A multiple choice question needs at least 2 choices.',
      'The answer is blank. Put the correct letter, such as B.',
      'The answer E has no matching choice. This question has 3 choices, A to C.',
      'The answer "nothing here" is not a letter or one of the choices.',
      'The answer "maybe" must be TRUE or FALSE.',
      'The answer is blank. Put TRUE or FALSE.',
      'The answer is blank.',
      'The file is empty.',
      'There are no questions under the headers.',
      'That file could not be read. Use an Excel file (.xlsx) or a CSV.',
    ]) {
      expect(messages).toContain(expected);
    }
  });
});

describe('the template works both ways', () => {
  it("reads gradely-app's own template with no issues", () => {
    const parsed = parseQuestionFile(gradelyAppTemplate);
    expect(parsed).toEqual(golden['gradely-app template']);
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions).toHaveLength(5);
  });

  it("hands out a template whose sheets match gradely-app's cell for cell, so gradely-app reads it too", () => {
    const ours = XLSX.read(buildTemplateWorkbook(), { type: 'array' });
    const theirs = XLSX.read(gradelyAppTemplate, { type: 'array' });
    expect(ours.SheetNames).toEqual(['Questions', 'Read me']);
    expect(ours.SheetNames).toEqual(theirs.SheetNames);
    for (const name of theirs.SheetNames) {
      const read = (book: XLSX.WorkBook) => XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, raw: false, defval: '', blankrows: true });
      expect(read(ours)).toEqual(read(theirs));
      expect(ours.Sheets[name]['!cols']?.map((col) => col.wch)).toEqual(theirs.Sheets[name]['!cols']?.map((col) => col.wch));
    }
  });
});

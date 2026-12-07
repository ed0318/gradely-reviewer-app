import type * as XlsxModule from 'xlsx';
import type { QuestionType } from '@/db/records';
import { DEFAULT_LINES, MAX_CHOICES, MIN_CHOICES, QUESTION_TYPES, choiceLetter } from '@/features/questions/questionRules';

/**
 * Ported from gradely-app/src/data/examImport.ts. Change both together and regenerate the parity golden.
 * The file format and every issue message are a contract shared by the two apps. The only differences
 * from the original are the types: the output has no id, and the types come from Reviewer's records.
 *
 * Turning a spreadsheet into questions.
 *
 * A teacher who already has a question bank in Excel should not have to retype
 * it, so this reads the first sheet of a workbook (or a CSV, or rows pasted
 * straight out of a sheet) and builds the same questions the editor would.
 *
 * Nothing here writes anything. It returns what it understood and what it did
 * not, row by row, and the screen shows both before the teacher commits — a
 * bad row is reported with its row number and skipped, never guessed at.
 */

export type ImportIssue = {
  /** The row as the teacher sees it in Excel: the header is row 1. Zero means the file as a whole. */
  row: number;
  message: string;
};

/** One question as the sheet describes it. The topic gives it its ids and its place. */
export type ImportedQuestion = {
  type: QuestionType;
  prompt: string;
  /** Greater than 0. */
  points: number;
  /** Multiple choice: 2 to 6 non-blank choices. Every other type: none. */
  choices: string[];
  /** Multiple: 'A' to 'F'. True or false: 'TRUE' or 'FALSE'. Identification: not empty. Essay: the guide, or ''. */
  answer: string;
  /** Essay: 1 to 20. Every other type: the default. */
  lines: number;
};

export type ParsedQuestions = {
  questions: ImportedQuestion[];
  issues: ImportIssue[];
  /** Directions the sheet carried for a section, by type. */
  directions: Partial<Record<QuestionType, string>>;
};

/* ------------------------------------------------------------------ *
 * Columns
 * ------------------------------------------------------------------ */

/** "Choice A", "choice_a" and "CHOICE-A" are all the same header. */
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const CHOICE_HEADERS = ['a', 'b', 'c', 'd', 'e', 'f'].map((l) => [`choice${l}`, `option${l}`, l]);

const HEADER_ALIASES: Record<string, string[]> = {
  type: ['type', 'questiontype', 'kind'],
  question: ['question', 'questions', 'prompt', 'item', 'statement'],
  answer: ['answer', 'correctanswer', 'answerkey', 'key', 'ans'],
  points: ['points', 'point', 'pts', 'score'],
  lines: ['lines', 'answerlines'],
  directions: ['sectiondirections', 'directions', 'direction'],
};

const TYPE_ALIASES: Record<string, QuestionType> = {
  multiple: 'multiple',
  multiplechoice: 'multiple',
  mc: 'multiple',
  mcq: 'multiple',
  choice: 'multiple',
  truefalse: 'truefalse',
  trueorfalse: 'truefalse',
  tf: 'truefalse',
  tof: 'truefalse',
  identification: 'identification',
  identify: 'identification',
  id: 'identification',
  shortanswer: 'identification',
  short: 'identification',
  fillintheblank: 'identification',
  essay: 'essay',
  explain: 'essay',
  longanswer: 'essay',
};

type Columns = {
  type: number;
  question: number;
  answer: number;
  points: number;
  lines: number;
  directions: number;
  choices: number[];
};

function findColumns(header: string[]): Columns {
  const heads = header.map(norm);
  const find = (names: string[]) => heads.findIndex((h) => names.includes(h));
  return {
    type: find(HEADER_ALIASES.type),
    question: find(HEADER_ALIASES.question),
    answer: find(HEADER_ALIASES.answer),
    points: find(HEADER_ALIASES.points),
    lines: find(HEADER_ALIASES.lines),
    directions: find(HEADER_ALIASES.directions),
    choices: CHOICE_HEADERS.map((names) => find(names)),
  };
}

/* ------------------------------------------------------------------ *
 * Rows
 * ------------------------------------------------------------------ */

const cell = (row: string[], at: number) => (at >= 0 ? String(row[at] ?? '').trim() : '');

/** "B", "b", "B.", "(B)" and "b)" are all the letter B. */
function asLetter(raw: string): string | null {
  const m = raw.trim().match(/^\(?([A-Za-z])[.)]?$/);
  return m ? m[1].toUpperCase() : null;
}

function asBoolean(raw: string): 'TRUE' | 'FALSE' | null {
  const v = raw.trim().toLowerCase();
  if (['true', 't', 'yes', 'y', '1'].includes(v)) return 'TRUE';
  if (['false', 'f', 'no', 'n', '0'].includes(v)) return 'FALSE';
  return null;
}

const isBlankRow = (r: readonly unknown[]) => r.every((c) => String(c ?? '').trim() === '');

/**
 * Reads rows the way a teacher wrote them: header first, then one question per row.
 * The header is the first row with anything in it, so a blank line above it
 * is no reason to refuse the sheet. `firstRow` is the sheet row `table[0]`
 * came from, so a problem is reported by the number Excel shows beside it.
 */
export function parseQuestionTable(table: readonly string[][], firstRow = 1): ParsedQuestions {
  const out: ParsedQuestions = { questions: [], issues: [], directions: {} };

  const head = table.findIndex((r) => !isBlankRow(r));
  if (head < 0) {
    out.issues.push({ row: 0, message: 'The file is empty.' });
    return out;
  }

  const cols = findColumns(table[head] as string[]);
  const missing: string[] = [];
  if (cols.type < 0) missing.push('type');
  if (cols.question < 0) missing.push('question');
  if (missing.length > 0) {
    out.issues.push({
      row: 0,
      message: `Row ${head + firstRow} needs headers named ${missing.join(' and ')}. Download the template to see the layout.`,
    });
    return out;
  }

  for (let i = head + 1; i < table.length; i += 1) {
    const row = table[i] as string[];
    if (isBlankRow(row)) continue;
    const at = i + firstRow;
    const fail = (message: string) => out.issues.push({ row: at, message });

    const rawType = cell(row, cols.type);
    if (!rawType) {
      fail('The type is blank.');
      continue;
    }
    const type = TYPE_ALIASES[norm(rawType)];
    if (!type) {
      fail(`"${rawType}" is not a type. Use ${QUESTION_TYPES.join(', ')}.`);
      continue;
    }

    const prompt = cell(row, cols.question);
    if (!prompt) {
      fail('The question is blank.');
      continue;
    }

    const rawPoints = cell(row, cols.points);
    let points = 1;
    if (rawPoints) {
      points = Number(rawPoints.replace(',', '.'));
      if (!Number.isFinite(points) || points <= 0) {
        fail(`"${rawPoints}" is not a valid number of points.`);
        continue;
      }
    }

    const q: ImportedQuestion = { type, prompt, points, choices: [], answer: type === 'truefalse' ? 'TRUE' : '', lines: DEFAULT_LINES };
    const rawAnswer = cell(row, cols.answer);

    if (type === 'multiple') {
      // Gaps are closed up: choice A, C and D become A, B and C. The letters are
      // positions, so a sheet with a hole in it cannot mean anything else.
      q.choices = cols.choices.map((c) => cell(row, c)).filter(Boolean);
      if (q.choices.length < MIN_CHOICES) {
        fail(`A multiple choice question needs at least ${MIN_CHOICES} choices.`);
        continue;
      }
      if (q.choices.length > MAX_CHOICES) {
        fail(`A multiple choice question holds at most ${MAX_CHOICES} choices.`);
        continue;
      }
      if (!rawAnswer) {
        fail('The answer is blank. Put the correct letter, such as B.');
        continue;
      }
      // The answer can be the letter, or the text of the correct choice itself.
      const letter = asLetter(rawAnswer);
      const byText = q.choices.findIndex((c) => c.toLowerCase() === rawAnswer.toLowerCase());
      const index = letter && letter.charCodeAt(0) - 65 < q.choices.length ? letter.charCodeAt(0) - 65 : byText;
      if (index < 0) {
        fail(
          letter
            ? `The answer ${letter} has no matching choice. This question has ${q.choices.length} choices, A to ${choiceLetter(q.choices.length - 1)}.`
            : `The answer "${rawAnswer}" is not a letter or one of the choices.`,
        );
        continue;
      }
      q.answer = choiceLetter(index);
    } else if (type === 'truefalse') {
      const bool = asBoolean(rawAnswer);
      if (!bool) {
        fail(rawAnswer ? `The answer "${rawAnswer}" must be TRUE or FALSE.` : 'The answer is blank. Put TRUE or FALSE.');
        continue;
      }
      q.answer = bool;
    } else if (type === 'identification') {
      if (!rawAnswer) {
        fail('The answer is blank.');
        continue;
      }
      q.answer = rawAnswer;
    } else {
      q.answer = rawAnswer;
      const lines = Number(cell(row, cols.lines));
      if (Number.isInteger(lines) && lines >= 1 && lines <= 20) q.lines = lines;
    }

    const dir = cell(row, cols.directions);
    if (dir && !out.directions[type]) out.directions[type] = dir;

    out.questions.push(q);
  }

  if (out.questions.length === 0 && out.issues.length === 0) {
    out.issues.push({ row: 0, message: 'There are no questions under the headers.' });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Sources
 * ------------------------------------------------------------------ */

/** Splits pasted text on a delimiter, honouring "quoted, cells" and doubled quotes. */
function splitDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  row.push(field);
  rows.push(row);
  return rows;
}

/** Rows pasted out of Excel or Sheets arrive tab-separated; a CSV pasted as text is comma-separated. */
export function parseQuestionText(text: string): ParsedQuestions {
  const clean = text.replace(/^﻿/, '');
  // The header's line decides, not a blank one pasted above it.
  const firstLine = clean.split(/\r?\n/).find((l) => l.trim() !== '') ?? '';
  // Some locales write CSV with semicolons, since their decimal mark is a comma.
  const delim = firstLine.includes('\t') ? '\t' : firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
  return parseQuestionTable(splitDelimited(clean, delim));
}

/**
 * SheetJS, loaded the first time a spreadsheet is read or the template is made
 * rather than when the app starts: it is about half a megabyte of code, and
 * expo-router loads every screen's imports at launch.
 */
export function xlsx(): typeof XlsxModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof XlsxModule = require('xlsx');
  return mod;
}

/**
 * Whether these bytes are well-formed UTF-8. A CSV from Google Sheets or
 * Numbers is UTF-8 with no byte-order mark, which SheetJS would otherwise read
 * as Windows-1252 ("Niño" arriving as "NiÃ±o"); one saved by older Excel is
 * Windows-1252, whose accented letters are not valid UTF-8, so it is left to
 * the default.
 */
function isUtf8(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    const extra = b < 0x80 ? 0 : b >= 0xc2 && b <= 0xdf ? 1 : b >= 0xe0 && b <= 0xef ? 2 : b >= 0xf0 && b <= 0xf4 ? 3 : -1;
    if (extra < 0 || i + extra >= bytes.length) return false;
    for (let k = 1; k <= extra; k += 1) if ((bytes[i + k] & 0xc0) !== 0x80) return false;
    i += extra + 1;
  }
  return true;
}

/** The first sheet of an .xlsx, .xls or .csv file, read from its bytes. */
export function parseQuestionFile(bytes: Uint8Array): ParsedQuestions {
  let table: string[][];
  let firstRow = 1;
  try {
    const XLSX = xlsx();
    // The code page only matters to text files; a workbook carries its own.
    const book = XLSX.read(bytes, { type: 'array', ...(isUtf8(bytes) ? { codepage: 65001 } : {}) });
    const sheet = book.Sheets[book.SheetNames[0]];
    if (!sheet) return { questions: [], issues: [{ row: 0, message: 'That file has no sheets in it.' }], directions: {} };
    // A sheet whose first cell in use is lower than A1 starts there.
    if (sheet['!ref']) firstRow = XLSX.utils.decode_range(sheet['!ref']).s.r + 1;
    // `raw: false` gives each cell as Excel shows it, so 0.5 stays "0.5" and a
    // number typed into an answer column does not arrive as 0.5000000001.
    // Blank rows are kept (and skipped when read) so each row's number is the
    // one Excel shows.
    table = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '', blankrows: true });
  } catch {
    return {
      questions: [],
      issues: [{ row: 0, message: 'That file could not be read. Use an Excel file (.xlsx) or a CSV.' }],
      directions: {},
    };
  }
  return parseQuestionTable(table, firstRow);
}

/* ------------------------------------------------------------------ *
 * The template
 * ------------------------------------------------------------------ */

export const TEMPLATE_HEADER = [
  'type',
  'question',
  'choice_a',
  'choice_b',
  'choice_c',
  'choice_d',
  'choice_e',
  'choice_f',
  'answer',
  'points',
  'section_directions',
];

const TEMPLATE_ROWS: string[][] = [
  ['multiple', 'What is 3/4 + 1/8?', '4/12', '7/8', '1', '5/8', '', '', 'B', '2', 'Encircle the letter of the correct answer.'],
  ['multiple', 'Which is greater than 0.6?', '1/2', '3/5', '2/3', '0.55', '', '', 'C', '2', ''],
  ['truefalse', 'A fraction can be greater than 1.', '', '', '', '', '', '', 'TRUE', '1', 'Write TRUE if the statement is correct, FALSE if it is not.'],
  ['identification', 'The top number of a fraction.', '', '', '', '', '', '', 'Numerator', '1', ''],
  ['essay', 'Explain why 0.5 = 1/2.', '', '', '', '', '', '', '0.5 is five tenths, which reduces to 1/2.', '5', ''],
];

export const README_ROWS: string[][] = [
  ['Column', 'What goes in it'],
  ['type', 'Required. multiple, truefalse, identification or essay.'],
  ['question', 'Required. The question as it should be printed.'],
  ['choice_a to choice_f', 'Multiple choice only. Fill in as many as you need, at least two. The letters A, B, C are assigned in order.'],
  ['answer', 'Multiple choice: the correct letter, such as B. True or false: TRUE or FALSE. Identification: the correct answer. Essay: an optional answer guide.'],
  ['points', 'Optional. A number. Left blank, it is 1.'],
  ['section_directions', 'Optional. Directions for that type of question, printed above its section. Only the first one for each type is used.'],
  ['', ''],
  ['Tips', 'Delete the example rows and type your own. Keep row 1 as it is. Only the first sheet is read.'],
];

/** The template workbook as bytes, ready to write to a file and share. */
export function buildTemplateWorkbook(): Uint8Array {
  const XLSX = xlsx();
  const book = XLSX.utils.book_new();

  const questions = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADER, ...TEMPLATE_ROWS]);
  questions['!cols'] = [{ wch: 16 }, { wch: 42 }, ...Array(6).fill({ wch: 14 }), { wch: 28 }, { wch: 8 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(book, questions, 'Questions');

  const readme = XLSX.utils.aoa_to_sheet(README_ROWS);
  readme['!cols'] = [{ wch: 22 }, { wch: 100 }];
  XLSX.utils.book_append_sheet(book, readme, 'Read me');

  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }));
}

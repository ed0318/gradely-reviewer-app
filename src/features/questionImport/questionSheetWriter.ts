import type * as XlsxModule from 'xlsx';
import type { QuestionType, SectionDirection, TopicQuestion } from '@/db/records';
import { DEFAULT_LINES, choiceLetter } from '@/features/questions/questionRules';
import { README_ROWS, TEMPLATE_HEADER, xlsx, type ImportedQuestion } from './questionSheet';

/**
 * A topic's questions as a workbook that the importers (here and in gradely-app's examImport.ts) read
 * back as the same questions. The layout is the template's plus a `lines` column, so an essay keeps its
 * lines. If the sheet format changes, change this with questionSheet.ts and examImport.ts in one pass.
 *
 * Pure: no SQL and no file access. Writing the file and sharing it is `shareTopicQuestions`.
 */

export type ExportableTopic = { questions: readonly TopicQuestion[]; directions: readonly SectionDirection[] };

/** Excel refuses a cell longer than this. */
export const MAX_CELL_LENGTH = 32_767;

const EXPORT_HEADER = [...TEMPLATE_HEADER, 'lines'];
const COLUMN_WIDTHS = [{ wch: 16 }, { wch: 42 }, ...Array(6).fill({ wch: 14 }), { wch: 28 }, { wch: 8 }, { wch: 40 }, { wch: 8 }];
const CHOICE_COLUMNS = 6;
const FALLBACK_FILE_NAME = 'Topic questions.xlsx';
const MAX_FILE_TITLE_LENGTH = 80;

/** The inverse of `toTopicQuestions`: each question as the sheet describes it, in the order given. */
export function toImportedQuestions(questions: readonly TopicQuestion[]): ImportedQuestion[] {
  return questions.map((question): ImportedQuestion => {
    const base = { type: question.type, prompt: question.question, points: question.point, choices: [] as string[], lines: DEFAULT_LINES };
    switch (question.type) {
      case 'multiple': {
        const correctAt = question.choices.findIndex((choice) => choice.isCorrect);
        return { ...base, choices: question.choices.map((choice) => choice.choiceText), answer: correctAt >= 0 ? choiceLetter(correctAt) : '' };
      }
      case 'truefalse':
        return { ...base, answer: question.answerIsTrue ? 'TRUE' : 'FALSE' };
      case 'identification':
        return { ...base, answer: question.answer };
      case 'essay':
        return { ...base, answer: question.answerGuide ?? '', lines: question.lines };
    }
  });
}

type SheetCell = { t: 's'; v: string } | { t: 'n'; v: number } | null;

/** A string cell, never a formula: a question that starts with `=`, `+`, `-` or `@` stays text in Excel. */
function textCell(text: string): SheetCell {
  if (text.length > MAX_CELL_LENGTH) throw new Error(`A cell holds ${text.length} characters; Excel allows ${MAX_CELL_LENGTH}.`);
  return text === '' ? null : { t: 's', v: text };
}

const numberCell = (value: number): SheetCell => ({ t: 'n', v: value });

/** The text a section's directions row should carry: nothing when the section prints none. */
function directionTextByType(directions: readonly SectionDirection[]): Map<QuestionType, string> {
  const byType = new Map<QuestionType, string>();
  for (const direction of directions) {
    if (direction.mode !== 'none' && direction.text.trim() !== '') byType.set(direction.questionType, direction.text);
  }
  return byType;
}

function toSheetRows(topic: ExportableTopic): SheetCell[][] {
  const directionByType = directionTextByType(topic.directions);
  const typesWithDirections = new Set<QuestionType>();
  const imported = toImportedQuestions(topic.questions);

  return imported.map((question) => {
    // Directions ride on the first row of each type only: the importers use only the first one.
    const isFirstOfType = !typesWithDirections.has(question.type);
    typesWithDirections.add(question.type);
    const direction = isFirstOfType ? (directionByType.get(question.type) ?? '') : '';

    const choiceCells = Array.from({ length: CHOICE_COLUMNS }, (_, index) => textCell(question.choices[index] ?? ''));
    return [
      textCell(question.type),
      textCell(question.prompt),
      ...choiceCells,
      textCell(question.answer),
      numberCell(question.points),
      textCell(direction),
      question.type === 'essay' ? numberCell(question.lines) : null,
    ];
  });
}

/** The topic as .xlsx bytes: a "Questions" sheet, then the template's "Read me". No author or creator is written. */
export function buildTopicWorkbook(topic: ExportableTopic): Uint8Array {
  const XLSX: typeof XlsxModule = xlsx();
  const book = XLSX.utils.book_new();

  const questions = XLSX.utils.aoa_to_sheet([EXPORT_HEADER, ...toSheetRows(topic)]);
  questions['!cols'] = COLUMN_WIDTHS;
  XLSX.utils.book_append_sheet(book, questions, 'Questions');

  const readme = XLSX.utils.aoa_to_sheet(README_ROWS);
  readme['!cols'] = [{ wch: 22 }, { wch: 100 }];
  XLSX.utils.book_append_sheet(book, readme, 'Read me');

  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }));
}

// Characters a file name cannot hold on Windows or Android, and control characters.
const FORBIDDEN_FILE_CHARACTERS = /[/\\:*?"<>|\u0000-\u001F\u007F]/g;

/** The topic title as a file name: unsafe characters out, spaces collapsed, at most 80 characters, `.xlsx`. */
export function buildExportFileName(title: string): string {
  const cleaned = title.replace(/[\t\n\r]/g, ' ').replace(FORBIDDEN_FILE_CHARACTERS, '').replace(/\s+/g, ' ').trim();
  // Cut by whole characters so an emoji is never split, then trim what the cut left at the end.
  const cut = Array.from(cleaned).slice(0, MAX_FILE_TITLE_LENGTH).join('').trim();
  return cut === '' ? FALLBACK_FILE_NAME : `${cut}.xlsx`;
}

import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildTemplateWorkbook, parseQuestionFile, parseQuestionText } from '../questionSheet';

const workbook = (rows: unknown[][], origin?: string) => {
  const sheet = origin ? XLSX.utils.sheet_add_aoa(XLSX.utils.aoa_to_sheet([]), rows, { origin }) : XLSX.utils.aoa_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Questions');
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }));
};

describe('importing exam questions', () => {
  it('reads the template it hands out', () => {
    const parsed = parseQuestionFile(buildTemplateWorkbook());
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions.map((q) => q.type)).toEqual(['multiple', 'multiple', 'truefalse', 'identification', 'essay']);
    // Fractions stay text, not dates.
    expect(parsed.questions[0].choices).toEqual(['4/12', '7/8', '1', '5/8']);
    expect(parsed.questions[0].answer).toBe('B');
  });

  it('reads a UTF-8 CSV with no byte-order mark, as Google Sheets saves one', () => {
    const csv = 'type,question,answer\nidentification,Ang tawag sa niño?,Niño\n';
    const parsed = parseQuestionFile(new TextEncoder().encode(csv));
    expect(parsed.questions[0].prompt).toBe('Ang tawag sa niño?');
    expect(parsed.questions[0].answer).toBe('Niño');
  });

  it('still reads a Windows-1252 CSV, as older Excel saves one', () => {
    const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
    const bytes = new Uint8Array([...ascii('type,question,answer\nidentification,Se'), 0xf1, ...ascii('or?,Oo\n')]);
    expect(parseQuestionFile(bytes).questions[0].prompt).toBe('Señor?');
  });

  it("reports a problem by the row number Excel shows, past blank rows", () => {
    const parsed = parseQuestionFile(
      workbook([['type', 'question', 'answer'], ['identification', 'Q1', 'A1'], [], ['identification', '', 'A3']]),
    );
    expect(parsed.questions).toHaveLength(1);
    expect(parsed.issues).toEqual([{ row: 4, message: 'The question is blank.' }]);
  });

  it('counts rows from where the sheet starts', () => {
    const parsed = parseQuestionFile(workbook([['type', 'question', 'answer'], ['identification', 'Q1', '']], 'A3'));
    expect(parsed.issues).toEqual([{ row: 4, message: 'The answer is blank.' }]);
  });

  it('finds the header under a blank first line of pasted rows', () => {
    const parsed = parseQuestionText('\ntype\tquestion\tanswer\nidentification\tQ\tA');
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions[0].prompt).toBe('Q');
  });

  it('names the row the header should be on when it is missing', () => {
    expect(parseQuestionText('question,answer\nQ,A').issues).toEqual([
      { row: 0, message: 'Row 1 needs headers named type. Download the template to see the layout.' },
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  describeImportButton,
  describeImportDone,
  describeIssueCount,
  describeReadResult,
  describeTypeCounts,
} from '../importMessages';
import { describeExcelRoomNote } from '@/features/questions/topicLimitWords';
import { parseQuestionText } from '../questionSheet';
import { COLUMN_GUIDE, describeColumnGuide } from '../sheetGuideContent';

const sheet = (...rows: string[]) => parseQuestionText(['type,question,choice_a,choice_b,answer', ...rows].join('\n'));

describe('describeReadResult (spoken after each read)', () => {
  it('says how many are ready', () => {
    expect(describeReadResult(sheet('identification,One,,,Yes', 'identification,Two,,,Yes'))).toBe('2 questions ready.');
    expect(describeReadResult(sheet('identification,One,,,Yes'))).toBe('1 question ready.');
  });

  it('adds the rows that need a fix', () => {
    const parsed = sheet('identification,One,,,Yes', 'bogus,Two,,,Yes', 'multiple,Three,,,A');
    expect(describeReadResult(parsed)).toBe('1 question ready, 2 rows need a fix.');
    expect(describeReadResult(sheet('identification,One,,,Yes', 'bogus,Two,,,Yes'))).toBe('1 question ready, 1 row needs a fix.');
  });

  it('says none are ready when every row has a problem', () => {
    expect(describeReadResult(sheet('bogus,One,,,Yes', 'bogus,Two,,,Yes'))).toBe('No questions ready, 2 rows need a fix.');
  });

  it('speaks the whole-file message when the file itself is the problem', () => {
    expect(describeReadResult(parseQuestionText('type,question,answer'))).toBe('No questions ready. There are no questions under the headers.');
    expect(describeReadResult({ questions: [], issues: [], directions: {} })).toBe('No questions ready.');
  });
});

describe('preview words', () => {
  it('counts by type, in section order', () => {
    const parsed = sheet('essay,E,,,', 'multiple,M1,x,y,A', 'multiple,M2,x,y,B', 'truefalse,T,,,TRUE');
    expect(describeTypeCounts(parsed.questions)).toBe('2 multiple choice · 1 true or false · 1 essay');
    expect(describeTypeCounts([])).toBe('');
  });

  it('words the issue count and the Import button', () => {
    expect(describeIssueCount(1)).toBe('1 row needs a fix');
    expect(describeIssueCount(9)).toBe('9 rows need a fix');
    expect(describeImportButton(0)).toBe('Nothing to import');
    expect(describeImportButton(1)).toBe('Import 1 question');
    expect(describeImportButton(100)).toBe('Import 100 questions');
  });

  it('words the Import button with only what will be added, never "(new ones only)" (Addendum D)', () => {
    expect(describeImportButton(35, 5)).toBe('Import 35 questions');
    expect(describeImportButton(35)).toBe('Import 35 questions');
    expect(describeImportButton(0, 5)).toBe('Nothing new to import');
    expect(describeImportButton(0, 5, true)).toBe('Nothing to import');
  });

  it('words the room note for an Excel file that does not fit (Addendum E)', () => {
    expect(describeExcelRoomNote(40)).toBe('This topic has room for 40 more questions, so the first 40 will be added. Make another topic for the rest.');
    expect(describeExcelRoomNote(1)).toBe('This topic has room for 1 more question, so the first one will be added. Make another topic for the rest.');
  });

  it('announces what was added to which topic', () => {
    expect(describeImportDone(5, 'Fractions')).toBe('5 questions added to Fractions.');
    expect(describeImportDone(1, 'Fractions')).toBe('1 question added to Fractions.');
  });
});

describe('column guide', () => {
  it('is read as one line per column', () => {
    const answer = COLUMN_GUIDE.find((entry) => entry.name === 'answer');
    expect(answer && describeColumnGuide(answer)).toBe(
      'answer. Required. Multiple choice: the correct letter. True or false: TRUE or FALSE. Identification: the answer itself. Essay: an optional answer guide. Example: B.',
    );
  });

  it('claims nothing false about printing or directions being shown', () => {
    const text = COLUMN_GUIDE.map((entry) => entry.what).join(' ');
    expect(text).not.toMatch(/print|paper/i);
  });
});

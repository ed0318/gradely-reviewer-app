/** What the header row of the sheet looks like, and a few rows under it, exactly as they would be typed. */
export const SAMPLE_HEADER = ['type', 'question', 'choice_a', 'choice_b', 'choice_c', 'choice_d', 'answer', 'points'];

export const SAMPLE_ROWS: string[][] = [
  ['multiple', 'What is 3/4 + 1/8?', '4/12', '7/8', '1', '5/8', 'B', '2'],
  ['truefalse', 'A fraction can be greater than 1.', '', '', '', '', 'TRUE', '1'],
  ['identification', 'The top number of a fraction.', '', '', '', '', 'Numerator', '1'],
  ['essay', 'Explain why 0.5 = 1/2.', '', '', '', '', 'Five tenths reduces to 1/2.', '5'],
];

/** Column widths for the example grid, in the same order as the header. */
export const SAMPLE_WIDTHS = [104, 190, 60, 60, 60, 60, 150, 56];

export type ColumnNeed = 'Required' | 'Optional' | 'Multiple choice only';

export type ColumnGuideEntry = { name: string; need: ColumnNeed; what: string; example: string };

export const COLUMN_GUIDE: ColumnGuideEntry[] = [
  {
    name: 'type',
    need: 'Required',
    what: 'The kind of question: multiple, truefalse, identification or essay.',
    example: 'multiple',
  },
  { name: 'question', need: 'Required', what: 'The wording exactly as it should show on the screen.', example: 'What is 3/4 + 1/8?' },
  {
    name: 'choice_a … choice_f',
    need: 'Multiple choice only',
    what: 'One choice per column. Fill in at least two and leave the rest blank. The letters A, B, C are added for you.',
    example: '7/8',
  },
  {
    name: 'answer',
    need: 'Required',
    what: 'Multiple choice: the correct letter. True or false: TRUE or FALSE. Identification: the answer itself. Essay: an optional answer guide.',
    example: 'B',
  },
  { name: 'points', need: 'Optional', what: 'A number. Left blank, it counts as 1.', example: '2' },
  {
    name: 'section_directions',
    need: 'Optional',
    what: 'Directions for that type of question. They are saved, but this app does not show them. Only the first one for each type is used.',
    example: 'Encircle the letter of the correct answer.',
  },
];

/** One column's guide as a screen reader says it, in one breath. */
export const describeColumnGuide = (entry: ColumnGuideEntry): string => `${entry.name}. ${entry.need}. ${entry.what} Example: ${entry.example}.`;

export const EXAMPLE_GRID_LABEL = 'Example sheet. Row 1 holds the headers. Rows 2 to 5 are example questions.';

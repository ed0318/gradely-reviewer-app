import type { BoardExam, TemplateLevel } from './templateTypes';

/** A school level, which has one list of subjects. The Board exam level has one list per board (`BOARD_SUBJECTS`). */
export type SchoolLevel = Exclude<TemplateLevel, 'board_exam'>;

/**
 * The subjects of each school level: gradely-app's names first, then the Reviewer-only MATATAG, Strengthened SHS and 2016 SHS Grade 12 names.
 * gradely-app's come from its `suggestedSubjects` (src/data/mock.ts), which is read only: the same names, so a student and
 * a teacher read the same words. They never change, because they form the subject keys and so the prefix of every set id.
 * A template's `subject` is one of these names (a test checks it). `gradeSubjects.ts` says which grade studies which.
 */
export const LEVEL_SUBJECTS: Record<SchoolLevel, readonly string[]> = {
  elementary: [
    'Filipino',
    'English',
    'Mathematics',
    'Science',
    'Araling Panlipunan',
    'Edukasyon sa Pagpapakatao',
    'MAPEH',
    'Edukasyong Pantahanan at Pangkabuhayan',
    'Language',
    'Reading and Literacy',
    'Makabansa',
  ],
  high_school: [
    'Filipino',
    'English',
    'Mathematics',
    'Science',
    'Araling Panlipunan',
    'Edukasyon sa Pagpapakatao',
    'MAPEH',
    'Technology and Livelihood Education',
    'General Mathematics',
    'Earth and Life Science',
    'Oral Communication',
    'Personal Development',
    'Effective Communication/Mabisang Komunikasyon',
    'Life and Career Skills',
    'General Science',
    'Pag-aaral ng Kasaysayan at Lipunang Pilipino',
    'Media and Information Literacy',
    'Introduction to the Philosophy of the Human Person',
    'Contemporary Philippine Arts from the Regions',
    '21st Century Literature',
    'Understanding Culture, Society and Politics',
    'Physical Science',
  ],
  college: [
    'Understanding the Self',
    'Readings in Philippine History',
    'The Contemporary World',
    'Mathematics in the Modern World',
    'Purposive Communication',
    'Art Appreciation',
    'Science, Technology and Society',
    'Ethics',
    'Life and Works of Rizal',
  ],
};

/** A board exam subject. `slug` is the short part of its key when the name's own slug would make a topic id too long (ids hold 59 characters). */
export type BoardSubject = { name: string; slug?: string };

/**
 * The subjects of each board exam (Ed 20 Dec): the content areas of the test, in the order they show. A key is the
 * name's slug unless a `slug` is given; existing keys never change. `scripts/lint-template-content.mjs` reads this
 * block by its shape (one `{ name: '...' }` entry per subject under each board key), so keep that shape.
 */
export const BOARD_SUBJECTS: Record<BoardExam, readonly BoardSubject[]> = {
  let: [{ name: 'General Education' }, { name: 'Professional Education' }],
  cse: [{ name: 'Verbal Ability' }, { name: 'Numerical Ability' }, { name: 'Analytical Ability' }, { name: 'General Information' }],
  nle: [
    { name: 'Fundamentals of Nursing' },
    { name: 'Community Health Nursing' },
    { name: 'Maternal and Child Nursing' },
    { name: 'Medical-Surgical Nursing' },
    { name: 'Psychiatric Nursing' },
  ],
  cpale: [
    { name: 'Financial Accounting and Reporting', slug: 'far' },
    { name: 'Advanced Financial Accounting and Reporting', slug: 'afar' },
    { name: 'Management Services', slug: 'ms' },
    { name: 'Auditing', slug: 'auditing' },
    { name: 'Taxation', slug: 'taxation' },
    { name: 'Regulatory Framework for Business Transactions', slug: 'rfbt' },
  ],
};

/** The board choice for the Board exam level, in the order it shows. */
export const BOARD_EXAMS: ReadonlyArray<{ key: BoardExam; label: string }> = [
  { key: 'let', label: 'LET' },
  { key: 'cse', label: 'CSE' },
  { key: 'nle', label: 'Nursing' },
  { key: 'cpale', label: 'CPA' },
];

/** The subjects a level lists, with their key slug when one is set: a board's own for the Board exam level (`board` null reads as no subjects). */
export function listSubjectDefinitions(level: TemplateLevel, board: BoardExam | null): readonly BoardSubject[] {
  if (level !== 'board_exam') return LEVEL_SUBJECTS[level].map((name) => ({ name }));
  return board ? BOARD_SUBJECTS[board] : [];
}

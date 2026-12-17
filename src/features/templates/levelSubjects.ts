import type { BoardExam, TemplateLevel } from './templateTypes';

/**
 * The subjects of each level, copied from gradely-app's `suggestedSubjects` (src/data/mock.ts), which is read only:
 * the same names, so a student and a teacher read the same words. The Board exam level has its own list (PRC and CSC
 * tables, not school subjects). A template's `subject` is one of these names (a test checks it).
 */
export const LEVEL_SUBJECTS: Record<TemplateLevel, readonly string[]> = {
  elementary: [
    'Filipino',
    'English',
    'Mathematics',
    'Science',
    'Araling Panlipunan',
    'Edukasyon sa Pagpapakatao',
    'MAPEH',
    'Edukasyong Pantahanan at Pangkabuhayan',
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
  board_exam: ['General Education', 'Professional Education'],
};

/** The Board exam filter, in the order it shows. Only the first has templates at launch. */
export const BOARD_EXAMS: ReadonlyArray<{ key: BoardExam; label: string; isAvailable: boolean }> = [
  { key: 'let', label: 'LET', isAvailable: true },
  { key: 'cse', label: 'CSE', isAvailable: false },
  { key: 'nle', label: 'Nursing', isAvailable: false },
  { key: 'cpale', label: 'CPA', isAvailable: false },
];
